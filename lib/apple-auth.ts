/**
 * Sign in with Apple — 서버 전용 토큰 교환/폐기 헬퍼
 *
 * - client_secret: ES256 JWT (.p8 EC 개인키로 서명) — 환경변수로만 주입, 코드/깃에 저장 금지
 *   · APPLE_SIGNIN_PRIVATE_KEY : .p8 PEM 내용 (-----BEGIN PRIVATE KEY----- ... )
 *   · APPLE_SIGNIN_KEY_ID      : .p8 Key ID
 *   · APPLE_SIGNIN_TEAM_ID     : Apple Team ID
 * - authorizationCode → refresh_token 교환(로그인), refresh_token revoke(회원탈퇴)
 * - client_id(aud)는 호출 측에서 전달 (iOS/Android Services ID 각각 다름)
 */

import crypto from 'crypto'

export const DEFAULT_APPLE_CLIENT_ID = 'com.trendsoccer.app'
const APPLE_TOKEN_URL = 'https://appleid.apple.com/auth/token'
const APPLE_REVOKE_URL = 'https://appleid.apple.com/auth/revoke'

function b64url(input: Buffer | string): string {
  return Buffer.from(input).toString('base64url')
}

/** 서명키/식별자 환경변수가 모두 설정됐는지 */
export function appleSigninConfigured(): boolean {
  return !!(
    process.env.APPLE_SIGNIN_PRIVATE_KEY &&
    process.env.APPLE_SIGNIN_KEY_ID &&
    process.env.APPLE_SIGNIN_TEAM_ID
  )
}

function getPrivateKeyPem(): string {
  // env에 \n 리터럴로 저장된 경우도 처리
  return (process.env.APPLE_SIGNIN_PRIVATE_KEY || '').replace(/\\n/g, '\n')
}

/** client_secret(ES256 JWT) 생성 — 단건 사용용 짧은 만료 */
export function generateClientSecret(clientId: string): string {
  const keyId = process.env.APPLE_SIGNIN_KEY_ID!
  const teamId = process.env.APPLE_SIGNIN_TEAM_ID!
  const now = Math.floor(Date.now() / 1000)

  const header = { alg: 'ES256', kid: keyId, typ: 'JWT' }
  const payload = {
    iss: teamId,
    iat: now,
    exp: now + 60 * 10, // 10분
    aud: 'https://appleid.apple.com',
    sub: clientId,
  }
  const signingInput = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(payload))}`
  const privateKey = crypto.createPrivateKey({ key: getPrivateKeyPem() })
  const signature = crypto.sign('SHA256', Buffer.from(signingInput), {
    key: privateKey,
    dsaEncoding: 'ieee-p1363', // ES256은 r||s (P1363) 포맷 필요
  })
  return `${signingInput}.${b64url(signature)}`
}

/** authorizationCode → refresh_token 교환 (로그인 시) */
export async function exchangeAuthorizationCode(
  code: string,
  clientId: string
): Promise<{ refresh_token?: string; access_token?: string } | null> {
  try {
    const clientSecret = generateClientSecret(clientId)
    const body = new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      client_id: clientId,
      client_secret: clientSecret,
    })
    const res = await fetch(APPLE_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
      signal: AbortSignal.timeout(7000),
    })
    if (!res.ok) {
      console.warn('[apple-auth] token exchange failed:', res.status, await res.text().catch(() => ''))
      return null
    }
    return await res.json()
  } catch (e) {
    console.error('[apple-auth] token exchange error:', e)
    return null
  }
}

/** refresh_token(또는 access_token) 폐기 (회원탈퇴 시) */
export async function revokeToken(
  token: string,
  clientId: string,
  tokenTypeHint: 'refresh_token' | 'access_token' = 'refresh_token'
): Promise<boolean> {
  try {
    const clientSecret = generateClientSecret(clientId)
    const body = new URLSearchParams({
      token,
      token_type_hint: tokenTypeHint,
      client_id: clientId,
      client_secret: clientSecret,
    })
    const res = await fetch(APPLE_REVOKE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
      signal: AbortSignal.timeout(7000),
    })
    // 성공 시 200 + 빈 본문
    if (!res.ok) {
      console.warn('[apple-auth] revoke failed:', res.status, await res.text().catch(() => ''))
      return false
    }
    return true
  } catch (e) {
    console.error('[apple-auth] revoke error:', e)
    return false
  }
}
