// app/api/user/delete/route.ts
// 회원 탈퇴 API - Foreign Key 제약조건 처리

import { NextResponse, NextRequest } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import crypto from 'crypto'
import { getRequesterEmail } from '@/lib/requester'
import { appleSigninConfigured, revokeToken, DEFAULT_APPLE_CLIENT_ID } from '@/lib/apple-auth'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

function hashEmail(email: string): string {
  return crypto.createHash('sha256').update(email.toLowerCase()).digest('hex')
}

export async function POST(request: NextRequest) {
  try {
    // 1️⃣ 본인 확인: 로그인한 본인 계정만 지운다 (웹 세션 또는 앱 JWT)
    const email = await getRequesterEmail(request)
    if (!email) {
      return NextResponse.json({ error: '로그인이 필요합니다.' }, { status: 401 })
    }

    // 본문의 email은 예전 호출과의 호환용. 본인과 다르면 지우지 않는다
    const body = await request.json().catch(() => null)
    if (typeof body?.email === 'string' && body.email.toLowerCase() !== email) {
      return NextResponse.json({ error: '본인 계정만 탈퇴할 수 있습니다.' }, { status: 403 })
    }

    // 2️⃣ 유저 존재 확인 + 프리미엄 관련 정보 전체 조회
    const { data: userData, error: fetchError } = await supabase
      .from('users')
      .select('id, promo_code, trial_used, trial_started_at, tier, premium_expires_at, apple_sub')
      .eq('email', email.toLowerCase())
      .single()

    if (fetchError || !userData) {
      console.error('❌ 유저 조회 실패:', fetchError?.message)
      return NextResponse.json({ error: '사용자를 찾을 수 없습니다.' }, { status: 404 })
    }

    const userId = userData.id
    console.log('✅ 유저 찾음:', userId)

    // 3️⃣ deleted_users에 기록 (재가입 시 프로모/체험판/프리미엄 중복 방지)
    const emailHash = hashEmail(email)

    // 결제 횟수 조회
    const { count: paymentCount } = await supabase
      .from('payments')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('status', 'success')

    // 마지막 결제일 조회
    const { data: lastPayment } = await supabase
      .from('payments')
      .select('order_date')
      .eq('user_id', userId)
      .eq('status', 'success')
      .order('order_date', { ascending: false })
      .limit(1)
      .maybeSingle()

    const { error: deletedInsertError } = await supabase
      .from('deleted_users')
      .upsert({
        email_hash: emailHash,
        promo_code: userData.promo_code || null,
        trial_used: userData.trial_used || false,
        had_trial: userData.trial_started_at !== null,  // ✅ 체험판 받은 적 있으면 true
        subscription_tier: userData.tier || 'free',     // ✅ 탈퇴 시점 tier 기록
        last_premium_expiry: userData.premium_expires_at || null, // ✅ 프리미엄 만료일
        total_payments: paymentCount || 0,              // ✅ 총 결제 횟수
        last_payment_date: lastPayment?.order_date || null, // ✅ 마지막 결제일
        apple_sub: (userData as any).apple_sub || null, // B45: Apple sub 이력 보존 (재가입 체험 재지급 방지)
        deleted_at: new Date().toISOString(),
      }, { onConflict: 'email_hash' })

    if (deletedInsertError) {
      console.warn('⚠️ deleted_users 저장 실패 (계속 진행):', deletedInsertError.message)
    } else {
      console.log('✅ deleted_users 저장 완료:', {
        trial_used: userData.trial_used,
        had_trial: userData.trial_started_at !== null,
        tier: userData.tier,
        payments: paymentCount,
      })
    }

    // 3.5️⃣ Apple 회원: Apple 토큰 revoke (App Store 요구사항) + 자격증명 삭제
    //   저장된 refresh_token이 있으면 Apple에 폐기 요청. 실패해도 탈퇴는 계속 진행.
    try {
      if (appleSigninConfigured()) {
        // B43-fix: apple_sub 우선 조회 (이메일 가리기/계정연동 시 users.email ≠ 토큰 email).
        //          레거시(이메일 키) 행 대비 email 폴백도 유지.
        const appleSub = (userData as any).apple_sub as string | null
        let appleCred: { refresh_token: string; client_id: string | null } | null = null

        if (appleSub) {
          const { data } = await supabase
            .from('apple_credentials')
            .select('refresh_token, client_id')
            .eq('apple_sub', appleSub)
            .maybeSingle()
          appleCred = (data as any) || null
        }
        if (!appleCred) {
          const { data } = await supabase
            .from('apple_credentials')
            .select('refresh_token, client_id')
            .eq('email', email.toLowerCase())
            .maybeSingle()
          appleCred = (data as any) || null
        }

        if (appleCred?.refresh_token) {
          const revoked = await revokeToken(
            appleCred.refresh_token,
            appleCred.client_id || DEFAULT_APPLE_CLIENT_ID
          )
          console.log(revoked ? '✅ Apple 토큰 revoke 완료' : '⚠️ Apple revoke 실패 (계속 진행)')
        }
        // 자격증명 정리 (sub + email 양쪽)
        if (appleSub) await supabase.from('apple_credentials').delete().eq('apple_sub', appleSub)
        await supabase.from('apple_credentials').delete().eq('email', email.toLowerCase())
      }
    } catch (e) {
      console.warn('⚠️ Apple revoke 처리 경고 (계속 진행):', e)
    }

    // 4️⃣ 관련 테이블 삭제 (Foreign Key 순서)
    const { error: protoSlipsError } = await supabase
      .from('proto_slips')
      .delete()
      .eq('user_id', userId)

    if (protoSlipsError) {
      console.warn('⚠️ proto_slips 삭제 경고:', protoSlipsError.message)
    } else {
      console.log('✅ proto_slips 삭제 완료')
    }

    const { error: subscriptionsError } = await supabase
      .from('subscriptions')
      .delete()
      .eq('user_id', userId)

    if (subscriptionsError) {
      console.warn('⚠️ subscriptions 삭제 경고:', subscriptionsError.message)
    } else {
      console.log('✅ subscriptions 삭제 완료')
    }

    const relatedTables = [
      'referral_history',
      'referral_codes',
      'user_settings',
      'user_preferences',
      'device_tokens', // B31: 탈퇴 시 FCM 디바이스 토큰 정리 (앱 호출 실패 대비 안전장치)
    ]

    for (const table of relatedTables) {
      try {
        const { error } = await supabase.from(table).delete().eq('user_id', userId)
        if (!error) console.log(`✅ ${table} 삭제 완료`)
      } catch (err) {
        console.warn(`⚠️ ${table} 삭제 경고:`, err)
      }
    }

    // 5️⃣ users 테이블에서 삭제
    const { error: deleteError } = await supabase
      .from('users')
      .delete()
      .eq('id', userId)

    if (deleteError) {
      console.error('❌ 유저 삭제 실패:', deleteError.message)
      return NextResponse.json(
        { error: '회원 탈퇴 처리 중 오류가 발생했습니다: ' + deleteError.message },
        { status: 500 }
      )
    }

    console.log('✅ 유저 완전히 삭제됨:', userId)

    return NextResponse.json({
      success: true,
      message: '회원 탈퇴가 완료되었습니다.'
    }, { status: 200 })

  } catch (error) {
    console.error('❌ API 에러:', error)
    return NextResponse.json({ error: '서버 오류가 발생했습니다.' }, { status: 500 })
  }
}
