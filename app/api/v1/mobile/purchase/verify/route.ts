/**
 * POST /api/v1/mobile/purchase/verify
 *
 * Google Play 인앱 결제 토큰을 백엔드에서 검증하고 구독 활성화.
 *
 * 2026-06-01부터 신규 상품 구조 (productId='premium' + basePlanId) + Play Developer API v2 사용.
 * 레거시 productId(premium_monthly/premium_quarterly)도 호환을 위해 허용.
 *
 * 흐름:
 *  1. Bearer JWT로 사용자 식별
 *  2. body 검증 (productId, purchaseToken)
 *  3. purchaseToken 멱등성 체크 (이미 처리된 토큰이면 현재 상태 반환)
 *  4. purchases.subscriptionsv2.get으로 토큰 검증
 *  5. basePlanId(신규) 또는 productId(레거시)로 요금제 결정
 *  6. subscriptionState 확인 (ACTIVE 또는 IN_GRACE_PERIOD 통과)
 *  7. payments + subscriptions insert + users.tier 업데이트
 *  8. acknowledgeSubscriptionV2 (3일 내 안 하면 자동 환불됨)
 *  9. 텔레그램 매출 알림 + PostHog 캡처
 */

import { NextRequest } from 'next/server'

import {
  ErrorCode,
  errorResponse,
  successResponse,
  capturePostHogEvent,
} from '@/lib/mobile-api'
import {
  getMobileSession,
  getServerSupabase,
} from '@/lib/mobile-auth'
import {
  verifySubscriptionV2,
  acknowledgeSubscriptionV2,
  getProductInfoByBasePlan,
  getProductInfo,
  extractBasePlanId,
  extractExpiryTime,
  isSubscriptionPayable,
  PRODUCT_ID,
  BASE_PLAN_MAP,
  LEGACY_PRODUCT_MAP,
} from '@/lib/google-play'
import {
  appleIapConfigured,
  fetchAndVerifyTransaction,
  fetchCurrentEntitlement,
  APPLE_IAP_BUNDLE_ID,
} from '@/lib/apple-iap'

// iOS App Store 상품 ID → 서버 basePlanId 매핑 (B44)
const IOS_PRODUCT_MAP: Record<string, string> = {
  monthly_plan: 'monthly-plan',
  quarterly_plan: 'quarterly-plan',
}

async function sendTelegramNotification(message: string) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN
  const chatId = process.env.TELEGRAM_CHAT_ID
  if (!botToken || !chatId) return

  try {
    await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: message,
        parse_mode: 'HTML',
      }),
      signal: AbortSignal.timeout(5000),
    })
  } catch (e) {
    console.warn('[purchase/verify] telegram failed:', (e as Error)?.message)
  }
}

/**
 * iOS(App Store) 결제 검증 — B44.
 * transactionId(purchaseToken)로 App Store Server API 조회 → JWS 검증 → 구독 부여.
 * Android 경로(POST 하단)와 응답 형식 동일. 멱등 키는 originalTransactionId.
 */
async function handleIosVerify(ctx: {
  supabase: ReturnType<typeof getServerSupabase>
  userId: string
  userEmail: string
  productId: string
  purchaseToken: string
}) {
  const { supabase, userId, userEmail, productId, purchaseToken } = ctx

  if (!appleIapConfigured()) {
    return errorResponse(
      503,
      ErrorCode.INTERNAL_ERROR,
      'Apple IAP 검증이 아직 구성되지 않았습니다(서버 키 미설정).'
    )
  }

  const basePlanId = IOS_PRODUCT_MAP[productId]
  const product = basePlanId ? BASE_PLAN_MAP[basePlanId] : null
  if (!product) {
    return errorResponse(400, ErrorCode.INVALID_PRODUCT, `Unknown iOS productId: ${productId}`, {
      allowed: Object.keys(IOS_PRODUCT_MAP),
    })
  }

  // 1. App Store Server API 조회 + JWS 검증 (운영 먼저 → Sandbox 폴백)
  let tx
  try {
    const verified = await fetchAndVerifyTransaction(purchaseToken)
    tx = verified.tx
  } catch (e: any) {
    console.warn('[purchase/verify][ios] verify failed:', e?.message)
    return errorResponse(400, ErrorCode.APPLE_TOKEN_INVALID, 'App Store 거래 검증에 실패했습니다.', {
      details: String(e?.message || '').slice(0, 200),
    })
  }

  // 2. 거래 내용 검증
  if (tx.bundleId && tx.bundleId !== APPLE_IAP_BUNDLE_ID) {
    return errorResponse(400, ErrorCode.APPLE_TOKEN_INVALID, `bundleId 불일치: ${tx.bundleId}`)
  }
  if (tx.productId && tx.productId !== productId) {
    return errorResponse(
      400,
      ErrorCode.INVALID_PRODUCT,
      `productId 불일치: 거래=${tx.productId} 요청=${productId}`
    )
  }
  if (tx.revocationDate) {
    return errorResponse(400, ErrorCode.APPLE_TOKEN_INVALID, '환불/취소된 거래입니다.')
  }

  // 3. appAccountToken(=회원 users.id) ↔ 요청 회원 매칭
  //    있으면 일치해야 하고, 없으면(오래된 거래 등) 요청 회원으로 귀속.
  const appAcct = (tx.appAccountToken || '').toLowerCase()
  if (appAcct && appAcct !== userId.toLowerCase()) {
    return errorResponse(403, ErrorCode.FORBIDDEN, '거래의 계정 식별자가 요청 회원과 다릅니다.')
  }

  // 4. 현재 유효 기간 조회 — Sandbox는 구독이 ~5분마다 자동 갱신돼 앱이 넘긴 단일 거래의
  //    expiresDate가 이미 과거일 수 있다. getAllSubscriptionStatuses로 "최신 거래"를 받아
  //    그 만료일로 부여한다. (단일 거래 만료로 하드 400 하지 않음 — 심사관 신규 결제도 즉시 통과)
  let effTx = tx
  try {
    const ent = await fetchCurrentEntitlement(purchaseToken)
    if (ent.latestTx && typeof ent.latestTx.expiresDate === 'number') effTx = ent.latestTx
  } catch (e) {
    console.warn('[purchase/verify][ios] 구독상태 조회 실패 — 넘어온 거래 기준:', (e as Error)?.message)
  }

  // 5. 멱등 키 = originalTransactionId (복원·갱신 공유), 만료는 최신 거래 기준
  const idemKey =
    effTx.originalTransactionId || tx.originalTransactionId || tx.transactionId || purchaseToken
  const expiresMs = typeof effTx.expiresDate === 'number' ? effTx.expiresDate : 0
  const expiresAt = new Date(expiresMs || Date.now())
  const startTime = new Date(
    typeof effTx.purchaseDate === 'number' ? effTx.purchaseDate : Date.now()
  )
  // 금액: 거래 JWS의 price(1/1000 단위)·currency로 기록(판매국 10개국, Apple 자동환산). 없으면 한국 정가.
  const amount =
    typeof effTx.price === 'number' ? Math.round(effTx.price / 1000) : product.price
  const currency = effTx.currency || 'KRW'

  // 5. 멱등성 — 같은 거래가 이미 처리됐는지
  const { data: existing } = await supabase
    .from('subscriptions')
    .select('id, plan, status, started_at, expires_at, user_id')
    .eq('payment_id', idemKey)
    .maybeSingle()

  if (existing) {
    if (existing.user_id !== userId) {
      // 다른 계정이 소유한 거래 — B42: 호출자 본인 상태를 data로 동봉
      const { data: caller } = await supabase
        .from('users')
        .select('tier, premium_expires_at')
        .eq('id', userId)
        .maybeSingle()
      return errorResponse(
        409,
        ErrorCode.TOKEN_ALREADY_USED,
        '이 거래는 다른 계정에서 이미 사용되었습니다.',
        {},
        {
          tier: caller?.tier ?? 'free',
          plan: null,
          expiresAt: caller?.premium_expires_at ?? null,
        }
      )
    }
    // 같은 회원 — 갱신/플랜변경(동일 originalTransactionId, 새 거래)이면 plan·만료 갱신.
    //   Sandbox 빠른 갱신·1↔3개월 변경이 중복으로 막히지 않도록 Apple expiresDate 기준 업데이트.
    const existingExp = existing.expires_at ? new Date(existing.expires_at as string) : null
    const needsUpdate =
      existing.plan !== product.plan || !existingExp || expiresAt.getTime() > existingExp.getTime()
    if (needsUpdate) {
      await supabase
        .from('subscriptions')
        .update({
          plan: product.plan,
          status: 'active',
          expires_at: expiresAt.toISOString(),
          price: amount,
          auto_renew: true,
        })
        .eq('id', existing.id)
      const { data: cu } = await supabase
        .from('users')
        .select('premium_expires_at')
        .eq('id', userId)
        .single()
      const curExp = cu?.premium_expires_at ? new Date(cu.premium_expires_at) : null
      const newExp = curExp && curExp > expiresAt ? curExp : expiresAt
      await supabase
        .from('users')
        .update({ tier: 'premium', premium_expires_at: newExp.toISOString() })
        .eq('id', userId)
      return successResponse({
        tier: 'premium',
        plan: product.plan,
        productId,
        basePlanId,
        expiresAt: newExp.toISOString(),
        startedAt: existing.started_at,
        autoRenewing: true,
        alreadyProcessed: false,
      })
    }
    const { data: u } = await supabase
      .from('users')
      .select('tier, premium_expires_at')
      .eq('id', userId)
      .single()
    return successResponse({
      tier: u?.tier ?? 'premium',
      plan: existing.plan,
      expiresAt: u?.premium_expires_at ?? existing.expires_at,
      startedAt: existing.started_at,
      autoRenewing: true,
      alreadyProcessed: true,
    })
  }

  // 6. payments insert
  const { error: paymentError } = await supabase.from('payments').insert({
    user_id: userId,
    order_id: idemKey,
    status: 'success',
    tid: tx.transactionId || idemKey,
    amount,
    buyer_email: userEmail,
    goods_name: product.label,
    payment_method: 'APPLE_IAP', // varchar(10) — 'APPSTORE_IAP'(12자)는 오버플로우
    order_date: startTime.toISOString(),
    raw_response: tx,
  })
  if (paymentError) {
    console.warn('[purchase/verify][ios] payments insert error (계속 진행):', paymentError.message)
  }

  // 7. subscriptions insert (payment_id = originalTransactionId — 멱등성 키)
  const { error: subError } = await supabase.from('subscriptions').insert({
    user_id: userId,
    plan: product.plan,
    status: 'active',
    started_at: startTime.toISOString(),
    expires_at: expiresAt.toISOString(),
    payment_id: idemKey,
    price: amount,
    payment_method: 'APPLE_IAP', // varchar(10)
    auto_renew: true, // 신규 결제는 자동갱신 ON. 해지는 ASSN V2 웹훅이 false로 전환.
  })
  if (subError) {
    if ((subError as any).code === '23505') {
      // 경합(동시 verify/webhook) → 이미 처리됨(멱등)으로 응답
      const { data: existingSub } = await supabase
        .from('subscriptions')
        .select('plan, started_at, expires_at')
        .eq('payment_id', idemKey)
        .maybeSingle()
      const { data: u2 } = await supabase
        .from('users')
        .select('tier, premium_expires_at')
        .eq('id', userId)
        .single()
      return successResponse({
        tier: u2?.tier ?? 'premium',
        plan: existingSub?.plan ?? product.plan,
        expiresAt: u2?.premium_expires_at ?? existingSub?.expires_at ?? expiresAt.toISOString(),
        startedAt: existingSub?.started_at ?? startTime.toISOString(),
        autoRenewing: true,
        alreadyProcessed: true,
      })
    }
    console.error('[purchase/verify][ios] subscriptions insert error:', subError.message)
    return errorResponse(500, ErrorCode.INTERNAL_ERROR, 'Failed to save subscription', {
      details: subError.message,
    })
  }

  // 8. users tier 업데이트 (현재 premium_expires_at과 비교해 더 늦은 것 선택)
  const { data: currentUser } = await supabase
    .from('users')
    .select('premium_expires_at')
    .eq('id', userId)
    .single()
  const currentExpires = currentUser?.premium_expires_at
    ? new Date(currentUser.premium_expires_at)
    : null
  const newExpiresAt = currentExpires && currentExpires > expiresAt ? currentExpires : expiresAt
  await supabase
    .from('users')
    .update({ tier: 'premium', premium_expires_at: newExpiresAt.toISOString() })
    .eq('id', userId)

  // 9. 텔레그램 매출 알림 + PostHog
  await sendTelegramNotification(
    `💰 <b>매출 발생!</b>\n\n` +
      `📋 상품: ${product.label}\n` +
      `💳 금액: ${currency} ${amount.toLocaleString()}\n` +
      `👤 이메일: ${userEmail}\n` +
      `🆔 거래번호: ${idemKey}\n` +
      `🕐 시간: ${new Date().toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' })}\n` +
      `🚪 채널: 📱 모바일 앱 (App Store IAP)`
  )
  capturePostHogEvent('subscription_completed', userId, {
    provider: 'APPLE_IAP',
    plan: product.plan,
    price: product.price,
    productId,
    autoRenewing: true,
  })

  // 10. 성공 응답 (Android와 동일 형식)
  return successResponse({
    tier: 'premium',
    plan: product.plan,
    productId,
    basePlanId,
    expiresAt: newExpiresAt.toISOString(),
    startedAt: startTime.toISOString(),
    autoRenewing: true,
    alreadyProcessed: false,
  })
}

export async function POST(request: NextRequest) {
  try {
    // 1. 인증 (모바일 JWT)
    const session = await getMobileSession(request)
    if (!session) {
      return errorResponse(401, ErrorCode.UNAUTHORIZED, 'Authentication required')
    }

    // 약관 동의는 토큰 클레임(termsAgreed, 발급 시점 스냅샷)이 아니라 DB(terms_agreed_at)로 판정.
    //   신규 가입 직후엔 동의를 마쳐도 앱이 들고 있는 토큰이 아직 termsAgreed=false라
    //   requireAuth 가 409 CONSENT_REQUIRED 를 내던 문제(2.1.6 체험 중 결제 차단)를 해소한다.
    //   B36(신규 세션 JWT sub=pending_users.id) 대비 email 폴백으로 실제 users 행을 확정하고,
    //   이후 payments/subscriptions/users insert·update 가 올바른 users.id 를 쓰게 한다.
    const supabase = getServerSupabase()
    let dbUser =
      (await supabase.from('users').select('id, email, terms_agreed_at').eq('id', session.userId).maybeSingle()).data
    if (!dbUser && session.email) {
      dbUser =
        (await supabase.from('users').select('id, email, terms_agreed_at').eq('email', session.email.toLowerCase()).maybeSingle()).data
    }
    if (!dbUser || !dbUser.terms_agreed_at) {
      return errorResponse(409, ErrorCode.CONSENT_REQUIRED, '약관 동의가 필요합니다.')
    }

    const userId = dbUser.id as string
    const userEmail = (dbUser.email as string) || session.email || ''

    // 2. body 파싱
    let body: any
    try {
      body = await request.json()
    } catch {
      return errorResponse(400, ErrorCode.VALIDATION_ERROR, 'Invalid JSON body')
    }

    const { productId, purchaseToken, platform, email } = body || {}

    if (!productId || typeof productId !== 'string') {
      return errorResponse(400, ErrorCode.VALIDATION_ERROR, 'productId is required')
    }
    if (!purchaseToken || typeof purchaseToken !== 'string') {
      return errorResponse(400, ErrorCode.VALIDATION_ERROR, 'purchaseToken is required')
    }
    // iOS(App Store) 분기 — B44. 이 블록에서 완결(구독 부여 + 응답).
    if (platform === 'ios') {
      return await handleIosVerify({ supabase, userId, userEmail, productId, purchaseToken })
    }
    if (platform && platform !== 'android') {
      return errorResponse(
        400,
        ErrorCode.VALIDATION_ERROR,
        `Unsupported platform: ${platform} (지원: android | ios)`
      )
    }

    // productId 검증 — 신규(premium) 또는 레거시(premium_monthly/premium_quarterly) 허용
    // 신규는 basePlanId로 요금제 구분, 레거시는 productId 자체로 구분
    const isLegacyProduct = productId in LEGACY_PRODUCT_MAP
    const isNewProduct = productId === PRODUCT_ID
    if (!isLegacyProduct && !isNewProduct) {
      return errorResponse(
        400,
        ErrorCode.INVALID_PRODUCT,
        `Unknown productId: ${productId}`,
        {
          allowed: [PRODUCT_ID, ...Object.keys(LEGACY_PRODUCT_MAP)],
          recommended: PRODUCT_ID,
          basePlans: Object.keys(BASE_PLAN_MAP),
        }
      )
    }

    // body의 email은 로그/디버깅 용도로만 — 인증은 JWT 기준
    const bodyEmail = typeof email === 'string' ? email.toLowerCase() : null
    if (bodyEmail && bodyEmail !== userEmail.toLowerCase()) {
      console.warn(
        `[purchase/verify] body email (${bodyEmail}) != JWT email (${userEmail}) — JWT 사용`
      )
    }

    // 3. 멱등성 — 같은 purchaseToken이 이미 처리되었는지
    const { data: existing } = await supabase
      .from('subscriptions')
      .select('id, plan, status, started_at, expires_at, user_id')
      .eq('payment_id', purchaseToken)
      .maybeSingle()

    if (existing) {
      // 같은 사용자가 같은 토큰 재전송 → 현재 상태 반환 (정상 멱등)
      // 다른 사용자가 같은 토큰 → 토큰 도용 시도, 차단
      if (existing.user_id !== userId) {
        console.warn(
          `[purchase/verify] purchaseToken collision — owner ${existing.user_id} vs caller ${userId}`
        )
        // B42: 409에도 "호출자 본인"의 구독 상태를 data로 동봉(타 계정 소유자 정보는 노출 안 함).
        //   앱은 data.tier===premium && expiresAt 미래면 성공 처리, 아니면 성공화면 미표시.
        const { data: caller } = await supabase
          .from('users')
          .select('tier, premium_expires_at')
          .eq('id', userId)
          .maybeSingle()
        const { data: callerSub } = await supabase
          .from('subscriptions')
          .select('plan, expires_at')
          .eq('user_id', userId)
          .eq('status', 'active')
          .gt('expires_at', new Date().toISOString())
          .order('expires_at', { ascending: false })
          .limit(1)
          .maybeSingle()
        return errorResponse(
          409,
          ErrorCode.TOKEN_ALREADY_USED,
          '이 구매 토큰은 다른 계정에서 이미 사용되었습니다.',
          {},
          {
            tier: caller?.tier ?? 'free',
            plan: callerSub?.plan ?? null,
            expiresAt: caller?.premium_expires_at ?? callerSub?.expires_at ?? null,
          }
        )
      }

      const { data: u } = await supabase
        .from('users')
        .select('tier, premium_expires_at')
        .eq('id', userId)
        .single()

      return successResponse({
        tier: u?.tier ?? 'premium',
        plan: existing.plan,
        expiresAt: u?.premium_expires_at ?? existing.expires_at,
        startedAt: existing.started_at,
        autoRenewing: true,
        alreadyProcessed: true,
      })
    }

    // 4. Google Play Developer API v2로 토큰 검증
    let purchase
    try {
      purchase = await verifySubscriptionV2(purchaseToken)
    } catch (e: any) {
      console.error('[purchase/verify] Google verify v2 error:', e?.message)
      return errorResponse(
        400,
        ErrorCode.GOOGLE_VERIFY_FAILED,
        'Google Play 토큰 검증에 실패했습니다.',
        { details: e?.message?.slice(0, 200) }
      )
    }

    // 5. 요금제 결정 — basePlanId 우선, 레거시면 productId fallback
    let product
    let basePlanIdUsed: string | null = null

    if (isNewProduct) {
      basePlanIdUsed = extractBasePlanId(purchase)
      if (!basePlanIdUsed) {
        return errorResponse(
          400,
          ErrorCode.GOOGLE_VERIFY_FAILED,
          'Google 응답에 basePlanId가 없습니다. lineItems[0].offerDetails.basePlanId 확인.',
          { subscriptionState: purchase.subscriptionState }
        )
      }
      product = getProductInfoByBasePlan(basePlanIdUsed)
      if (!product) {
        return errorResponse(
          400,
          ErrorCode.INVALID_PRODUCT,
          `Unknown basePlanId: ${basePlanIdUsed}`,
          { allowedBasePlans: Object.keys(BASE_PLAN_MAP) }
        )
      }
    } else {
      // 레거시 productId — 이미 위에서 LEGACY_PRODUCT_MAP에 있음 확정
      product = getProductInfo(productId)!
    }

    // 6. 구독 상태 확인 (ACTIVE 또는 IN_GRACE_PERIOD만 통과)
    if (!isSubscriptionPayable(purchase)) {
      return errorResponse(
        402,
        ErrorCode.PAYMENT_PENDING,
        '구독이 활성 상태가 아닙니다.',
        {
          subscriptionState: purchase.subscriptionState,
          retryAfterSec: 60,
        }
      )
    }

    // 7. 시간/플랜 정보 추출 (v2는 ISO 8601 string)
    const startTime = new Date(purchase.startTime)
    const expiryTimeStr = extractExpiryTime(purchase)
    if (!expiryTimeStr) {
      return errorResponse(
        400,
        ErrorCode.GOOGLE_VERIFY_FAILED,
        'Google 응답에 expiryTime이 없습니다.'
      )
    }
    const expiresAt = new Date(expiryTimeStr)
    const autoRenewing = !!purchase.lineItems?.[0]?.autoRenewingPlan?.autoRenewEnabled
    const orderId = purchase.latestOrderId || purchaseToken

    // 6. payments + subscriptions insert + users 업데이트 (트랜잭션 대신 순차)

    // 탈퇴 재가입자 텔레그램 알림용 체크
    const { data: deletedRecord } = await supabase
      .from('deleted_users')
      .select('deleted_at, subscription_tier, total_payments')
      .eq('email_hash', require('crypto').createHash('sha256').update(userEmail.toLowerCase()).digest('hex'))
      .maybeSingle()

    // 6-A. payments insert
    const { error: paymentError } = await supabase.from('payments').insert({
      user_id: userId,
      order_id: orderId,
      status: 'success',
      tid: orderId,
      amount: product.price,
      buyer_email: userEmail,
      goods_name: product.label,
      payment_method: 'PLAY_IAP',
      order_date: startTime.toISOString(),
      raw_response: purchase,
    })
    if (paymentError) {
      console.warn('[purchase/verify] payments insert error (계속 진행):', paymentError.message)
    }

    // 6-B. subscriptions insert (payment_id = purchaseToken — 멱등성 키)
    const { error: subError } = await supabase.from('subscriptions').insert({
      user_id: userId,
      plan: product.plan,
      status: 'active',
      started_at: startTime.toISOString(),
      expires_at: expiresAt.toISOString(),
      payment_id: purchaseToken,
      price: product.price,
      payment_method: 'PLAY_IAP',
      auto_renew: true, // Play 구독은 기본 자동갱신 ON, 취소 시 webhook이 false로 전환
    })
    if (subError) {
      // 🆕 B39: payment_id UNIQUE 인덱스 충돌(23505) = webhook self-heal 또는 동시 verify가 이미 처리함.
      //   에러가 아니라 "이미 처리됨(멱등)"으로 응답한다(앱이 결제 실패로 처리하지 않도록).
      if ((subError as any).code === '23505') {
        console.log('[purchase/verify] payment_id 중복(경합) → alreadyProcessed 로 응답')
        const { data: existingSub } = await supabase
          .from('subscriptions')
          .select('plan, started_at, expires_at')
          .eq('payment_id', purchaseToken)
          .maybeSingle()
        const { data: u2 } = await supabase
          .from('users')
          .select('tier, premium_expires_at')
          .eq('id', userId)
          .single()
        return successResponse({
          tier: u2?.tier ?? 'premium',
          plan: existingSub?.plan ?? product.plan,
          expiresAt: u2?.premium_expires_at ?? existingSub?.expires_at ?? expiresAt.toISOString(),
          startedAt: existingSub?.started_at ?? startTime.toISOString(),
          autoRenewing: true,
          alreadyProcessed: true,
        })
      }
      console.error('[purchase/verify] subscriptions insert error:', subError.message)
      return errorResponse(
        500,
        ErrorCode.INTERNAL_ERROR,
        'Failed to save subscription',
        { details: subError.message }
      )
    }

    // 6-C. users tier 업데이트 (현재 premium_expires_at과 비교해서 더 늦은 것 선택)
    const { data: currentUser } = await supabase
      .from('users')
      .select('premium_expires_at')
      .eq('id', userId)
      .single()

    const currentExpires = currentUser?.premium_expires_at
      ? new Date(currentUser.premium_expires_at)
      : null
    const newExpiresAt =
      currentExpires && currentExpires > expiresAt ? currentExpires : expiresAt

    await supabase
      .from('users')
      .update({
        tier: 'premium',
        premium_expires_at: newExpiresAt.toISOString(),
      })
      .eq('id', userId)

    // 8. Google Play에 acknowledge (3일 내 안 하면 자동 환불됨)
    // v2: 'ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED'면 이미 ack됨, 그 외엔 호출
    if (purchase.acknowledgementState !== 'ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED') {
      acknowledgeSubscriptionV2(purchaseToken).catch(() => {})
    }

    // 8. 텔레그램 알림 + PostHog
    if (deletedRecord) {
      const alertMsg =
        `⚠️ <b>탈퇴 재가입 유저 결제!</b> (Play IAP)\n\n` +
        `👤 이메일: ${userEmail}\n` +
        `📅 이전 탈퇴일: ${deletedRecord.deleted_at}\n` +
        `💎 이전 티어: ${deletedRecord.subscription_tier || 'unknown'}\n` +
        `💰 이전 결제 횟수: ${deletedRecord.total_payments || 0}회\n` +
        `🆔 주문번호: ${orderId}`
      await sendTelegramNotification(alertMsg)
    }

    await sendTelegramNotification(
      `💰 <b>매출 발생!</b>\n\n` +
        `📋 상품: ${product.label}\n` +
        `💳 금액: ₩${product.price.toLocaleString()}\n` +
        `👤 이메일: ${userEmail}\n` +
        `🆔 주문번호: ${orderId}\n` +
        `🕐 시간: ${new Date().toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' })}\n` +
        `🚪 채널: 📱 모바일 앱 (Play IAP)`
    )

    capturePostHogEvent('subscription_completed', userId, {
      provider: 'PLAY_IAP',
      plan: product.plan,
      price: product.price,
      productId,
      autoRenewing,
    })

    // 9. 성공 응답
    return successResponse({
      tier: 'premium',
      plan: product.plan,                                // 'monthly' | 'quarterly'
      productId: isNewProduct ? PRODUCT_ID : productId,  // 'premium' (신규) | 레거시 ID
      basePlanId: basePlanIdUsed,                         // 신규 케이스만 채워짐. 레거시는 null
      expiresAt: newExpiresAt.toISOString(),
      startedAt: startTime.toISOString(),
      autoRenewing,
      alreadyProcessed: false,
    })
  } catch (error) {
    console.error('[purchase/verify] unexpected error:', error)
    return errorResponse(
      500,
      ErrorCode.INTERNAL_ERROR,
      'Internal server error',
      { details: (error as Error)?.message?.slice(0, 200) }
    )
  }
}
