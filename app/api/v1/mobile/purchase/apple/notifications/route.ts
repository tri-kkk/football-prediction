/**
 * POST /api/v1/mobile/purchase/apple/notifications
 *
 * App Store Server Notifications V2 수신 (B44). Android RTDN과 같은 역할:
 * 갱신·해지·만료·환불을 Apple이 직접 보내 /me(구독 상태)에 반영한다.
 *
 * - 인증 없음(Apple이 호출). 대신 signedPayload의 JWS 서명을 Apple 루트로 검증한다.
 * - App Store Connect → App Information → App Store Server Notifications 에 이 URL 등록.
 * - 성공 처리 시 200. 서명 검증 실패 등은 400(Apple이 일정 횟수 재시도).
 */

import { NextRequest, NextResponse } from 'next/server'

import { getServerSupabase } from '@/lib/mobile-auth'
import { verifyAppleNotification } from '@/lib/apple-iap'
import { BASE_PLAN_MAP } from '@/lib/google-play'

// iOS 상품 ID → basePlanId (verify route와 동일)
const IOS_PRODUCT_MAP: Record<string, string> = {
  monthly_plan: 'monthly-plan',
  quarterly_plan: 'quarterly-plan',
}

function planInfo(productId?: string) {
  const basePlanId = productId ? IOS_PRODUCT_MAP[productId] : undefined
  return basePlanId ? BASE_PLAN_MAP[basePlanId] : null
}

// 권한 부여/연장 계열
const GRANT_TYPES = new Set([
  'SUBSCRIBED',
  'DID_RENEW',
  'OFFER_REDEEMED',
  'RENEWAL_EXTENDED',
  'RENEWAL_EXTENSION',
])
// 권한 종료 계열
const REVOKE_TYPES = new Set([
  'EXPIRED',
  'GRACE_PERIOD_EXPIRED',
  'REFUND',
  'REVOKE',
])

export async function POST(request: NextRequest) {
  let signedPayload: string | undefined
  try {
    const body = await request.json()
    signedPayload = body?.signedPayload
  } catch {
    return NextResponse.json({ error: 'invalid body' }, { status: 400 })
  }
  if (!signedPayload || typeof signedPayload !== 'string') {
    return NextResponse.json({ error: 'signedPayload required' }, { status: 400 })
  }

  let verified
  try {
    verified = await verifyAppleNotification(signedPayload)
  } catch (e: any) {
    console.warn('[apple-notif] verify failed:', e?.message)
    return NextResponse.json({ error: 'verification failed' }, { status: 400 })
  }

  const { payload, transaction, renewalInfo } = verified
  const notificationType = String(payload.notificationType || '')
  const subtype = String(payload.subtype || '')

  // TEST 알림(등록 확인용)은 바로 200
  if (notificationType === 'TEST') {
    console.log('[apple-notif] TEST received')
    return NextResponse.json({ ok: true }, { status: 200 })
  }

  const origTxId = transaction?.originalTransactionId || transaction?.transactionId
  if (!origTxId) {
    console.warn('[apple-notif] no originalTransactionId; type=', notificationType)
    return NextResponse.json({ ok: true }, { status: 200 })
  }

  const supabase = getServerSupabase()

  // 구독 행 조회 (payment_id = originalTransactionId)
  const { data: sub } = await supabase
    .from('subscriptions')
    .select('id, user_id, plan, status, expires_at, auto_renew')
    .eq('payment_id', origTxId)
    .maybeSingle()

  const autoRenewFromInfo =
    renewalInfo?.autoRenewStatus === undefined || renewalInfo?.autoRenewStatus === null
      ? undefined
      : renewalInfo.autoRenewStatus === 1
  const expiresMs = typeof transaction?.expiresDate === 'number' ? transaction!.expiresDate : null
  const expiresAtIso = expiresMs ? new Date(expiresMs).toISOString() : null

  try {
    if (GRANT_TYPES.has(notificationType)) {
      if (sub) {
        await supabase
          .from('subscriptions')
          .update({
            status: 'active',
            ...(expiresAtIso ? { expires_at: expiresAtIso } : {}),
            ...(autoRenewFromInfo !== undefined ? { auto_renew: autoRenewFromInfo } : {}),
          })
          .eq('id', sub.id)
        await bumpUser(supabase, sub.user_id, expiresAtIso)
      } else {
        // self-heal: verify 없이 갱신 알림이 먼저 온 경우 — appAccountToken으로 회원 매칭해 삽입
        const userId = (transaction?.appAccountToken || '').toLowerCase() || null
        const product = planInfo(transaction?.productId)
        if (userId && product && expiresAtIso) {
          const startIso = new Date(
            typeof transaction?.purchaseDate === 'number' ? transaction!.purchaseDate : Date.now()
          ).toISOString()
          const { error } = await supabase.from('subscriptions').insert({
            user_id: userId,
            plan: product.plan,
            status: 'active',
            started_at: startIso,
            expires_at: expiresAtIso,
            payment_id: origTxId,
            price: product.price,
            payment_method: 'APPLE_IAP', // varchar(10)
            auto_renew: autoRenewFromInfo ?? true,
          })
          if (!error) await bumpUser(supabase, userId, expiresAtIso)
          else if ((error as any).code !== '23505')
            console.warn('[apple-notif] self-heal insert err:', error.message)
        } else {
          console.warn('[apple-notif] grant but no sub row & cannot self-heal (type=%s)', notificationType)
        }
      }
    } else if (notificationType === 'DID_CHANGE_RENEWAL_STATUS') {
      if (sub) {
        const autoRenew =
          autoRenewFromInfo !== undefined
            ? autoRenewFromInfo
            : subtype === 'AUTO_RENEW_ENABLED'
        await supabase.from('subscriptions').update({ auto_renew: autoRenew }).eq('id', sub.id)
      }
    } else if (REVOKE_TYPES.has(notificationType)) {
      if (sub) {
        const status =
          notificationType === 'REFUND' || notificationType === 'REVOKE' ? 'refunded' : 'expired'
        await supabase
          .from('subscriptions')
          .update({ status, auto_renew: false, cancelled_at: new Date().toISOString() })
          .eq('id', sub.id)
        await recomputeUserTier(supabase, sub.user_id)
      }
    } else {
      // DID_CHANGE_RENEWAL_PREF, PRICE_INCREASE, DID_FAIL_TO_RENEW 등은 no-op
      console.log('[apple-notif] no-op type=%s subtype=%s', notificationType, subtype)
    }
  } catch (e: any) {
    console.error('[apple-notif] handler error:', e?.message)
    // 처리 중 오류여도 200 — Apple 재시도 폭주 방지(로그로 추적)
  }

  return NextResponse.json({ ok: true }, { status: 200 })
}

/** 구독 만료일이 현재보다 늦으면 users.premium_expires_at/tier 갱신 */
async function bumpUser(
  supabase: ReturnType<typeof getServerSupabase>,
  userId: string,
  expiresAtIso: string | null
) {
  if (!expiresAtIso) return
  const { data: u } = await supabase
    .from('users')
    .select('premium_expires_at')
    .eq('id', userId)
    .maybeSingle()
  const cur = u?.premium_expires_at ? new Date(u.premium_expires_at) : null
  const next = new Date(expiresAtIso)
  const newer = cur && cur > next ? cur : next
  await supabase
    .from('users')
    .update({ tier: 'premium', premium_expires_at: newer.toISOString() })
    .eq('id', userId)
}

/** 활성 구독이 더 없고 만료가 지났으면 free로 강등 */
async function recomputeUserTier(
  supabase: ReturnType<typeof getServerSupabase>,
  userId: string
) {
  const nowIso = new Date().toISOString()
  const { data: active } = await supabase
    .from('subscriptions')
    .select('expires_at')
    .eq('user_id', userId)
    .eq('status', 'active')
    .gt('expires_at', nowIso)
    .order('expires_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (active?.expires_at) {
    await supabase
      .from('users')
      .update({ tier: 'premium', premium_expires_at: active.expires_at })
      .eq('id', userId)
    return
  }
  // 체험/프로모로 아직 유효할 수 있으니 premium_expires_at 만 보고 강등 판단
  const { data: u } = await supabase
    .from('users')
    .select('premium_expires_at')
    .eq('id', userId)
    .maybeSingle()
  const stillValid = u?.premium_expires_at && new Date(u.premium_expires_at) > new Date()
  if (!stillValid) {
    await supabase.from('users').update({ tier: 'free' }).eq('id', userId)
  }
}
