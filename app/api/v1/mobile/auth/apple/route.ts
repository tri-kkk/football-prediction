/**
 * POST /api/v1/mobile/auth/apple
 *
 * iOS/Android 앱에서 Sign in with Apple로 받은 identityToken(JWS)을 검증하고
 * NextAuth 호환 JWT를 발급. (google/naver와 동일 인터페이스)
 *
 * 흐름:
 *  1. identityToken → Apple 공개키(JWKS)로 서명검증 + iss/aud/exp 확인, sub 추출
 *  2. lib/mobile-auth.ts의 handleMobileOAuthLogin이 users/pending/deleted 처리
 *  3. 응답 envelope으로 반환
 *
 * 참고:
 *  - 로그인 검증엔 .p8 비밀키 불필요 (Apple 공개키로만 검증).
 *  - 계정 연동은 이메일 기준(정책 ⓐ). "이메일 숨기기" 사용 시 relay 주소로 별도 계정.
 *  - aud 허용값: iOS = com.trendsoccer.app, Android(Services ID) = com.trendsoccer.app.signin,
 *    TrendCoach iOS = com.trendsoccer.coach
 *  - name은 최초 로그인 시에만 body.fullName으로 전달됨 (identityToken엔 이름 없음).
 *  - .p8 수령 후: 회원탈퇴 revoke용으로 발급 client_id(aud) 저장 로직 추가 예정 (Phase B).
 */

import { NextRequest } from 'next/server'
import { headers } from 'next/headers'
import crypto from 'crypto'

import { handleMobileOAuthLogin, getServerSupabase } from '@/lib/mobile-auth'
import { ErrorCode, errorResponse, getRequestIP, successResponse } from '@/lib/mobile-api'
import { appleSigninConfigured, exchangeAuthorizationCode } from '@/lib/apple-auth'

const APPLE_ISS = 'https://appleid.apple.com'
const APPLE_KEYS_URL = 'https://appleid.apple.com/auth/keys'
const ALLOWED_AUD = (
  process.env.APPLE_ALLOWED_AUD || 'com.trendsoccer.app,com.trendsoccer.app.signin,com.trendsoccer.coach'
)
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean)

interface AppleJWK {
  kty: string
  kid: string
  use: string
  alg: string
  n: string
  e: string
}

// Apple 공개키 캐시 (1시간)
let _keysCache: { keys: AppleJWK[]; at: number } | null = null

async function getAppleKeys(): Promise<AppleJWK[]> {
  if (_keysCache && Date.now() - _keysCache.at < 60 * 60 * 1000) {
    return _keysCache.keys
  }
  const res = await fetch(APPLE_KEYS_URL, { signal: AbortSignal.timeout(5000) })
  if (!res.ok) throw new Error(`Apple JWKS fetch failed: ${res.status}`)
  const data = await res.json()
  _keysCache = { keys: data.keys || [], at: Date.now() }
  return _keysCache.keys
}

function decodeSegment(seg: string): any {
  return JSON.parse(Buffer.from(seg, 'base64url').toString('utf8'))
}

interface AppleClaims {
  sub: string
  email?: string
  emailVerified: boolean
  isPrivateEmail: boolean
  aud: string
}

/**
 * Apple identityToken(RS256 JWS) 검증.
 * - 서명: Apple JWKS의 매칭 kid 공개키로 RS256 검증
 * - 클레임: iss(appleid.apple.com), aud(허용목록), exp(만료)
 */
async function verifyAppleIdentityToken(idToken: string): Promise<AppleClaims | null> {
  try {
    const parts = idToken.split('.')
    if (parts.length !== 3) return null

    const header = decodeSegment(parts[0])
    const payload = decodeSegment(parts[1])

    if (header.alg !== 'RS256' || !header.kid) return null

    // 1) 서명 검증
    const keys = await getAppleKeys()
    const jwk = keys.find((k) => k.kid === header.kid)
    if (!jwk) {
      console.warn('[Apple] no matching JWK for kid:', header.kid)
      return null
    }
    const publicKey = crypto.createPublicKey({ key: jwk as any, format: 'jwk' })
    const signingInput = `${parts[0]}.${parts[1]}`
    const signature = Buffer.from(parts[2], 'base64url')
    const valid = crypto.verify('RSA-SHA256', Buffer.from(signingInput), publicKey, signature)
    if (!valid) {
      console.warn('[Apple] signature verify failed')
      return null
    }

    // 2) 클레임 검증
    if (payload.iss !== APPLE_ISS) {
      console.warn('[Apple] iss mismatch:', payload.iss)
      return null
    }
    const auds: string[] = Array.isArray(payload.aud) ? payload.aud : [payload.aud]
    const matchedAud = auds.find((a) => ALLOWED_AUD.includes(a))
    if (!matchedAud) {
      console.warn('[Apple] aud not allowed:', auds)
      return null
    }
    if (typeof payload.exp !== 'number' || payload.exp * 1000 <= Date.now()) {
      console.warn('[Apple] token expired')
      return null
    }
    if (!payload.sub || typeof payload.sub !== 'string') return null

    return {
      sub: payload.sub,
      email: typeof payload.email === 'string' ? payload.email : undefined,
      emailVerified: payload.email_verified === true || payload.email_verified === 'true',
      isPrivateEmail: payload.is_private_email === true || payload.is_private_email === 'true',
      aud: matchedAud,
    }
  } catch (e) {
    console.error('[Apple] verify error:', e)
    return null
  }
}

/** body.fullName(문자열 또는 {givenName, familyName})을 표시 이름으로 정규화 */
function normalizeName(fullName: any): string | null {
  if (!fullName) return null
  if (typeof fullName === 'string') return fullName.trim() || null
  if (typeof fullName === 'object') {
    const composed = [fullName.givenName, fullName.familyName].filter(Boolean).join(' ').trim()
    return composed || null
  }
  return null
}

export async function POST(request: NextRequest) {
  try {
    let body: any
    try {
      body = await request.json()
    } catch {
      return errorResponse(400, ErrorCode.VALIDATION_ERROR, 'Invalid JSON body')
    }

    const { identityToken, authorizationCode, fullName, email: bodyEmail, deviceInfo } = body || {}

    if (!identityToken || typeof identityToken !== 'string') {
      return errorResponse(400, ErrorCode.VALIDATION_ERROR, 'identityToken is required')
    }

    const apple = await verifyAppleIdentityToken(identityToken)
    if (!apple) {
      return errorResponse(401, ErrorCode.APPLE_TOKEN_INVALID, 'Invalid or expired Apple token')
    }

    // 이메일: 토큰 email 우선, 없으면 최초 로그인 시 body.email
    const email = (apple.email || (typeof bodyEmail === 'string' ? bodyEmail : '') || '')
      .toLowerCase()
      .trim()
    if (!email) {
      return errorResponse(
        400,
        ErrorCode.EMAIL_REQUIRED,
        'Apple 계정에서 이메일 정보를 받을 수 없습니다.'
      )
    }

    const name = normalizeName(fullName)

    const headersList = await headers()
    const ip = getRequestIP(headersList)

    const result = await handleMobileOAuthLogin(
      {
        provider: 'apple',
        providerId: apple.sub,
        email,
        name,
        avatarUrl: null,
      },
      { ip, deviceInfo }
    )

    if (!result.ok) {
      return errorResponse(result.status, result.code, result.message, result.extra)
    }

    // 회원탈퇴 revoke 대비: authorizationCode → refresh_token 교환 후 저장 (best-effort)
    // 서명키(.p8) 환경변수가 설정된 경우에만 동작. 실패해도 로그인은 성공 처리.
    if (
      authorizationCode &&
      typeof authorizationCode === 'string' &&
      appleSigninConfigured()
    ) {
      try {
        const tokenRes = await exchangeAuthorizationCode(authorizationCode, apple.aud)
        if (tokenRes?.refresh_token) {
          // B43-fix: apple_sub로 키잉 (이메일 가리기/계정연동 시 users.email과 토큰 email이
          // 달라 탈퇴 revoke 조회가 빗나가던 문제 해결). user_id도 함께 보존.
          await getServerSupabase()
            .from('apple_credentials')
            .upsert(
              {
                apple_sub: apple.sub,
                user_id: result.user.userId,
                email,
                refresh_token: tokenRes.refresh_token,
                client_id: apple.aud,
                updated_at: new Date().toISOString(),
              },
              { onConflict: 'apple_sub' }
            )
        }
      } catch (e) {
        console.warn('[Apple] refresh_token 저장 실패 (로그인은 계속):', e)
      }
    }

    return successResponse({
      session: result.session,
      user: result.user,
    })
  } catch (error) {
    console.error('[Apple Mobile Auth] unexpected error:', error)
    return errorResponse(500, ErrorCode.INTERNAL_ERROR, 'Internal server error')
  }
}
