/**
 * POST /api/v1/mobile/auth/google
 *
 * Flutter 앱에서 google_sign_in으로 받은 accessToken을 검증하고
 * NextAuth 호환 JWT를 발급.
 *
 * 흐름:
 *  1. accessToken → Google userinfo 검증
 *  2. lib/mobile-auth.ts의 handleMobileOAuthLogin이 users/pending/deleted 로직 처리
 *  3. 응답 envelope으로 반환
 *
 * 참고: Flutter google_sign_in은 accessToken과 idToken을 모두 발급함.
 * 본 엔드포인트는 accessToken 기반 — Naver와 인터페이스 통일.
 *
 * TrendCoach 앱(google_sign_in 7)은 accessToken 대신 idToken을 보낸다.
 *  - body.idToken이 있으면 Google tokeninfo로 서명·만료를 확인하고,
 *    aud(발급 대상 OAuth 클라이언트)가 GOOGLE_CLIENT_ID(웹과 같은 값) 또는 GOOGLE_MOBILE_CLIENT_IDS(쉼표 구분)에 있어야 통과.
 *  - 환경변수가 비어 있으면 idToken 로그인은 막는다(다른 앱이 받은 토큰 재사용 방지).
 *  - accessToken 흐름(메인 앱)은 그대로.
 */

import { NextRequest } from 'next/server'
import { headers } from 'next/headers'

import { handleMobileOAuthLogin } from '@/lib/mobile-auth'
import { ErrorCode, errorResponse, getRequestIP, successResponse } from '@/lib/mobile-api'

interface GoogleProfile {
  sub: string // Google user ID (안정적 식별자)
  email?: string
  email_verified?: boolean
  name?: string
  given_name?: string
  family_name?: string
  picture?: string
  locale?: string
}

async function verifyGoogleToken(accessToken: string): Promise<GoogleProfile | null> {
  try {
    const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(5000),
    })
    if (!res.ok) {
      console.warn('[Google] verify status:', res.status)
      return null
    }
    const data: GoogleProfile = await res.json()
    if (!data.sub || !data.email) {
      console.warn('[Google] verify missing sub/email')
      return null
    }
    return data
  } catch (e) {
    console.error('[Google] verify error:', e)
    return null
  }
}

const GOOGLE_ISS = ['accounts.google.com', 'https://accounts.google.com']
// 기본으로 웹 로그인(NextAuth)과 같은 GOOGLE_CLIENT_ID 를 허용한다(앱이 serverClientId 로 그 값을 쓴다).
// iOS 클라이언트 ID 등은 GOOGLE_MOBILE_CLIENT_IDS 에 쉼표로 더한다.
const GOOGLE_ALLOWED_AUD = [process.env.GOOGLE_CLIENT_ID || '', ...(process.env.GOOGLE_MOBILE_CLIENT_IDS || '')
  .split(',')]
  .map((s) => s.trim())
  .filter(Boolean)

interface GoogleTokenInfo extends GoogleProfile {
  aud?: string
  iss?: string
  exp?: string
}

async function verifyGoogleIdToken(idToken: string): Promise<GoogleProfile | null> {
  try {
    const res = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`,
      { signal: AbortSignal.timeout(5000) }
    )
    if (!res.ok) {
      console.warn('[Google] idToken verify status:', res.status)
      return null
    }
    const info: GoogleTokenInfo = await res.json()
    if (!info.aud || !GOOGLE_ALLOWED_AUD.includes(info.aud)) {
      console.warn('[Google] idToken aud not allowed:', info.aud)
      return null
    }
    if (!info.iss || !GOOGLE_ISS.includes(info.iss)) {
      console.warn('[Google] idToken iss invalid:', info.iss)
      return null
    }
    if (!info.exp || Number(info.exp) * 1000 < Date.now()) {
      console.warn('[Google] idToken expired')
      return null
    }
    if (!info.sub || !info.email) return null
    // tokeninfo는 email_verified를 문자열 'true'/'false'로 준다.
    const verified = String(info.email_verified) === 'true'
    return { ...info, email_verified: verified }
  } catch (e) {
    console.error('[Google] idToken verify error:', e)
    return null
  }
}

export async function POST(request: NextRequest) {
  try {
    let body: any
    try {
      body = await request.json()
    } catch {
      return errorResponse(400, ErrorCode.VALIDATION_ERROR, 'Invalid JSON body')
    }
    const { accessToken, idToken, deviceInfo } = body || {}

    const hasIdToken = typeof idToken === 'string' && idToken.length > 0
    if (!hasIdToken && (!accessToken || typeof accessToken !== 'string')) {
      return errorResponse(400, ErrorCode.VALIDATION_ERROR, 'accessToken or idToken is required')
    }
    if (hasIdToken && GOOGLE_ALLOWED_AUD.length === 0) {
      console.error('[Google] GOOGLE_CLIENT_ID/GOOGLE_MOBILE_CLIENT_IDS not set — idToken login disabled')
      return errorResponse(503, ErrorCode.INTERNAL_ERROR, 'Google sign-in is not configured')
    }

    const googleUser = hasIdToken
      ? await verifyGoogleIdToken(idToken)
      : await verifyGoogleToken(accessToken)
    if (!googleUser) {
      return errorResponse(401, ErrorCode.GOOGLE_TOKEN_INVALID, 'Invalid or expired Google token')
    }

    if (!googleUser.email) {
      return errorResponse(
        400,
        ErrorCode.EMAIL_REQUIRED,
        '구글 계정에서 이메일 정보를 받을 수 없습니다.'
      )
    }

    // email_verified=false인 경우 차단 (선택적)
    if (googleUser.email_verified === false) {
      return errorResponse(
        400,
        ErrorCode.EMAIL_REQUIRED,
        '이메일 인증되지 않은 구글 계정입니다. 다른 계정으로 시도해주세요.'
      )
    }

    const headersList = await headers()
    const ip = getRequestIP(headersList)

    const result = await handleMobileOAuthLogin(
      {
        provider: 'google',
        providerId: googleUser.sub,
        email: googleUser.email,
        name: googleUser.name || googleUser.given_name || null,
        avatarUrl: googleUser.picture || null,
      },
      { ip, deviceInfo }
    )

    if (!result.ok) {
      return errorResponse(result.status, result.code, result.message, result.extra)
    }

    return successResponse({
      session: result.session,
      user: result.user,
    })
  } catch (error) {
    console.error('[Google Mobile Auth] unexpected error:', error)
    return errorResponse(500, ErrorCode.INTERNAL_ERROR, 'Internal server error')
  }
}
