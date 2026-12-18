import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import crypto from 'crypto'
import { sendTelegram } from '@/lib/telegram'
import { signMobileJWT, resolveCurrentTier, TOKEN_MAX_AGE_SEC, getMobileSession } from '@/lib/mobile-auth'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

const PROMO_END_DATE = new Date('2026-03-01T00:00:00+09:00')

/**
 * 🆕 2.1.6: 약관 동의 완료 시 모바일 JWT 재발급용 세션 객체.
 *   로그인 응답(`/api/v1/mobile/auth/*`)의 `session`과 동일 구조 — { accessToken, tokenType, expiresAt }.
 *   claims: termsAgreed=true, sub=users.id (effective tier/만료는 resolveCurrentTier로 최신값).
 *   refresh token 없음(시스템에 없음) — access token 단일 + 만료시각(30일).
 *   응답에 '추가'만 하므로 구버전 앱은 이 필드를 무시해도 기존 동작 그대로.
 */
async function buildMobileSession(
  userId: string,
  email: string,
  name: string | null,
  avatarUrl: string | null,
) {
  const { tier, premiumExpiresAt } = await resolveCurrentTier(userId)
  const accessToken = await signMobileJWT({
    userId,
    email,
    name: name ?? null,
    avatarUrl: avatarUrl ?? null,
    tier,
    premiumExpiresAt,
    termsAgreed: true,
  })
  return {
    accessToken,
    tokenType: 'Bearer' as const,
    expiresAt: new Date(Date.now() + TOKEN_MAX_AGE_SEC * 1000).toISOString(),
  }
}

/**
 * 보안(2026-12-18): 새 토큰은 요청에 붙은 모바일 JWT(Authorization: Bearer)의 이메일이
 * 요청 email 과 같을 때만 준다. 이전에는 이메일만 알면 그 계정의 토큰을 받을 수 있었다.
 * 동의 처리 자체는 그대로 하고, 조건이 안 맞으면 응답에서 session 만 뺀다
 * (메인 앱은 session 이 없으면 기존 토큰을 계속 쓴다 — 외주팀 확인, 웹은 session 을 쓰지 않는다).
 */
async function issueSession(
  canIssue: boolean,
  userId: string,
  email: string,
  name: string | null,
  avatarUrl: string | null,
) {
  if (!canIssue) return undefined
  return buildMobileSession(userId, email, name, avatarUrl)
}

export async function POST(request: NextRequest) {
  let body: any = {}
  
  try {
    console.log('🔍 약관 동의 API 시작')

    try {
      body = await request.json()
    } catch (parseError) {
      console.error('❌ JSON 파싱 실패:', parseError)
      return NextResponse.json(
        { error: 'Invalid request body' },
        { status: 400 }
      )
    }

    const { email, termsAgreed, privacyAgreed, marketingAgreed } = body

    console.log('📥 요청 데이터:', { email, termsAgreed, privacyAgreed, marketingAgreed })

    if (!email) {
      return NextResponse.json({ error: '이메일이 필요합니다.' }, { status: 400 })
    }

    if (!termsAgreed || !privacyAgreed) {
      return NextResponse.json({ error: '필수 약관에 동의해주세요.' }, { status: 400 })
    }

    const emailLower = email.toLowerCase()
    const caller = await getMobileSession(request)
    const canIssue = !!caller?.email && caller.email.toLowerCase() === emailLower

    // ✅ users 테이블 확인
    const { data: existingUser, error: existingError } = await supabase
      .from('users')
      .select('id, terms_agreed_at')
      .eq('email', emailLower)
      .single()

    if (existingError && existingError.code !== 'PGRST116') {
      console.error('❌ users 조회 실패:', existingError)
      return NextResponse.json({ error: 'DB 조회 오류' }, { status: 500 })
    }

    if (existingUser) {
      console.log('✅ 기존 users 찾음')
      
      if (existingUser.terms_agreed_at) {
        console.log('✅ 이미 약관 동의함')
        return NextResponse.json({
          success: true,
          alreadyAgreed: true,
          session: await issueSession(canIssue, existingUser.id, emailLower, null, null),
        })
      }
      
      // 약관 미동의 상태 → 업데이트
      const now = new Date().toISOString()
      const { error: updateError } = await supabase
        .from('users')
        .update({
          terms_agreed_at: now,
          privacy_agreed_at: now,
          marketing_agreed: marketingAgreed || false,
          marketing_agreed_at: marketingAgreed ? now : null,
        })
        .eq('email', emailLower)

      if (updateError) {
        console.error('❌ users 업데이트 실패:', updateError)
        return NextResponse.json({ error: 'Update failed' }, { status: 500 })
      }

      return NextResponse.json({
        success: true,
        message: '약관 동의가 완료되었습니다.',
        session: await issueSession(canIssue, existingUser.id, emailLower, null, null),
      })
    }

    // ✅ pending_users 확인
    const { data: pendingUser, error: pendingError } = await supabase
      .from('pending_users')
      .select('*')
      .eq('email', emailLower)
      .single()

    if (pendingError && pendingError.code !== 'PGRST116') {
      return NextResponse.json({ error: 'DB 조회 오류' }, { status: 500 })
    }

    if (!pendingUser) {
      return NextResponse.json({ error: '사용자 정보를 찾을 수 없습니다.' }, { status: 404 })
    }

    console.log('✅ pending_users 찾음')

    // ✅ 프로모션 처리
    const now = new Date()
    const isPromoPeriod = now < PROMO_END_DATE
    const promoCode = pendingUser.pending_promo && isPromoPeriod ? pendingUser.pending_promo : null

    // ✅ 탈퇴 이력 확인 (재가입 시 체험판 중복 방지) — 이메일 해시 + Apple sub 둘 다 (B45)
    const emailHash = crypto.createHash('sha256').update(emailLower).digest('hex')
    const appleSub: string | null =
      pendingUser.provider === 'apple' ? (pendingUser.provider_id || null) : null

    const [emailRes, subRes] = await Promise.all([
      supabase
        .from('deleted_users')
        .select('trial_used, had_trial, promo_code, subscription_tier, total_payments')
        .eq('email_hash', emailHash)
        .limit(1)
        .maybeSingle(),
      appleSub
        ? supabase
            .from('deleted_users')
            .select('trial_used, had_trial, promo_code, subscription_tier, total_payments')
            .eq('apple_sub', appleSub)
            .limit(1)
            .maybeSingle()
        : Promise.resolve({ data: null } as any),
    ])
    const deletedRecords = [emailRes.data, (subRes as any).data].filter(Boolean) as any[]

    const hasDeleteHistory = deletedRecords.length > 0
    // ✅ 이전에 프리미엄(체험/프로모/결제)을 받은 적 있으면 차단 — 이메일 또는 sub 중 하나라도 이력 있으면
    const hadTrial = deletedRecords.some((d) => d?.trial_used === true || d?.had_trial === true)
    const hadPremium = deletedRecords.some(
      (d) => d?.subscription_tier === 'premium' || !!d?.promo_code || (d?.total_payments ?? 0) > 0
    )
    const shouldBlockTrial = hadTrial || hadPremium
    console.log('🔍 탈퇴 이력:', { hasDeleteHistory, hadTrial, hadPremium, shouldBlockTrial, appleSub: !!appleSub })

    let tier = 'premium'
    let premiumExpiresAt: string
    let promoAppliedAt = null
    let trialStartedAt: string | null = now.toISOString()
    let trialUsed = true

    if (promoCode === 'LAUNCH_2026') {
      // 프로모션 코드 있으면 프로모션 기간 우선 적용
      premiumExpiresAt = PROMO_END_DATE.toISOString()
      promoAppliedAt = now.toISOString()
      trialStartedAt = null
      trialUsed = false // 프로모 유저는 trial 소진 안 함
      console.log('🎉 프로모션 적용')
    } else if (hasDeleteHistory && shouldBlockTrial) {
      // ✅ 재가입 + 이전에 프리미엄 혜택을 어떤 형태로든 받은 적 있으면 → free로 시작
      // (체험판, 프로모션, 유료 결제 모두 포함)
      tier = 'free'
      premiumExpiresAt = null as any
      trialStartedAt = null
      trialUsed = false
      console.log('🚫 탈퇴 이력 + 프리미엄 사용 이력 → free 시작 (trial:', hadTrial, ', premium:', hadPremium, ')')
    } else if (hasDeleteHistory && !shouldBlockTrial) {
      // ✅ 탈퇴 이력은 있지만 프리미엄 혜택을 전혀 못 받은 경우 → 48시간 체험판 허용
      const trialEnd = new Date(now.getTime() + 48 * 60 * 60 * 1000)
      premiumExpiresAt = trialEnd.toISOString()
      console.log('🎁 탈퇴 재가입 + 프리미엄 미사용 → 48시간 체험판 적용')
    } else {
      // ✅ 완전 신규 가입 (탈퇴 이력 없음) → 48시간 체험판
      const trialEnd = new Date(now.getTime() + 48 * 60 * 60 * 1000)
      premiumExpiresAt = trialEnd.toISOString()
      console.log('🎁 신규 가입 48시간 체험판 적용, 만료:', trialEnd.toISOString())
    }

    // ✅ users 테이블에 INSERT
    const { data: newUser, error: insertError } = await supabase
      .from('users')
      .insert({
        // 🆕 B36: users.id 를 pending_users.id 와 동일하게 맞춘다.
        //   모바일 로그인 시 발급된 JWT 의 sub 는 pending_users.id 이므로,
        //   users.id 를 새로 생성하면(JWT sub ≠ users.id) /me·consents 등 id 기반 조회가
        //   실제 users 행을 못 찾아 동의값이 저장/조회되지 않는다. → 동일 id 로 생성해 일치시킴.
        id: pendingUser.id,
        email: emailLower,
        name: pendingUser.name,
        avatar_url: pendingUser.avatar_url,
        provider: pendingUser.provider,
        provider_id: pendingUser.provider_id,
        apple_sub: appleSub, // B45: Apple 회원 sub 저장 (sub 우선조회 / 체험 중복방지 기준)
        signup_ip: pendingUser.signup_ip,
        signup_country: pendingUser.signup_country,
        signup_country_code: pendingUser.signup_country_code,
        
        // 약관 동의
        terms_agreed_at: now.toISOString(),
        privacy_agreed_at: now.toISOString(),
        marketing_agreed: marketingAgreed || false,
        marketing_agreed_at: marketingAgreed ? now.toISOString() : null,
        
        // 티어 & 프로모션
        tier: tier,
        promo_code: promoCode,
        promo_applied_at: promoAppliedAt,
        premium_expires_at: premiumExpiresAt,

        // ✅ 체험판
        trial_used: trialUsed,
        trial_started_at: trialStartedAt,
        
        // 기타
        created_at: pendingUser.created_at || now.toISOString(),
        last_login_at: now.toISOString(),
      })
      .select('id, tier, promo_code')
      .single()

    if (insertError) {
      console.error('❌ users 삽입 실패:', insertError)
      return NextResponse.json({ error: 'Insert failed' }, { status: 500 })
    }

    console.log('✅ users 삽입 완료:', newUser.id)

    // 📨 신규 가입 텔레그램 알림 (비차단)
    const tierLabel = promoCode ? '프로모션' : trialUsed ? '48시간 체험' : tier === 'premium' ? '프리미엄' : '무료'
    // 🆕 가입 채널 판별 (User-Agent 기반)
    const ua = request.headers.get('user-agent') || ''
    const clientType = request.headers.get('x-client-type') // 앱이 명시적으로 보낼 경우 우선
    let channel = '🌐 웹'
    if (clientType === 'mobile' || clientType === 'app') {
      channel = '📱 모바일 앱'
    } else if (/okhttp|Dart|Flutter|CFNetwork|TrendSoccer/i.test(ua) && !/Mozilla/i.test(ua)) {
      channel = '📱 모바일 앱'
    } else if (/Mobile|Android|iPhone|iPad/i.test(ua) && /Mozilla/i.test(ua)) {
      channel = '📱 모바일 웹'
    }
    sendTelegram(
      `🎉 <b>신규 가입!</b>\n\n` +
      `👤 ${pendingUser.name || emailLower}\n` +
      `🌍 ${pendingUser.signup_country || '-'}\n` +
      `🎫 ${tierLabel}\n` +
      `🚪 ${channel}`
    ).catch(() => {})

    // ✅ pending_users 삭제
    const { error: deleteError } = await supabase
      .from('pending_users')
      .delete()
      .eq('email', emailLower)

    if (deleteError) {
      console.warn('⚠️ pending_users 삭제 실패 (무시)')
    }

    return NextResponse.json({
      success: true,
      isTrial: trialUsed,
      message: promoCode
        ? '🎉 프로모션이 적용되었습니다.'
        : trialUsed
          ? '🎁 48시간 프리미엄 체험이 시작되었습니다!'
          : '✅ 회원가입이 완료되었습니다.',
      session: await issueSession(
        canIssue,
        newUser.id,
        emailLower,
        pendingUser.name ?? null,
        pendingUser.avatar_url ?? null,
      ),
    })

  } catch (error) {
    console.error('❌ API 에러:', error)
    return NextResponse.json({ error: '서버 오류가 발생했습니다.' }, { status: 500 })
  }
}

// ✅ GET: 약관 동의 상태 확인
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const email = searchParams.get('email')

    if (!email) {
      return NextResponse.json({ error: '이메일이 필요합니다.' }, { status: 400 })
    }

    const emailLower = email.toLowerCase()

    const { data: userData } = await supabase
      .from('users')
      .select('id, terms_agreed_at')
      .eq('email', emailLower)
      .single()

    if (userData && userData.terms_agreed_at) {
      return NextResponse.json({ termsAgreed: true, agreed: true })
    }

    const { data: pendingData } = await supabase
      .from('pending_users')
      .select('id')
      .eq('email', emailLower)
      .single()

    if (pendingData) {
      return NextResponse.json({ termsAgreed: false, pending: true })
    }

    return NextResponse.json({ termsAgreed: false, pending: false })

  } catch (error) {
    console.error('❌ GET 에러:', error)
    return NextResponse.json({ termsAgreed: false }, { status: 200 })
  }
}
