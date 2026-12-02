/**
 * POST (and GET) /api/v1/mobile/auth/apple/callback
 *
 * Android Sign in with Apple(웹 OAuth) 흐름의 return URL.
 * Apple이 form_post(response_mode)로 보내는 결과를 앱이 읽는 intent:// 로 302 relay.
 * 검증은 하지 않고 값만 그대로 전달 — 실제 토큰 검증은 /api/v1/mobile/auth/apple 에서 수행.
 *
 * 앱팀 스펙(sign_in_with_apple 8.1.0):
 *  - 성공: intent://callback?code=..&id_token=..&state=..&user=..#Intent;package=<pkg>;scheme=<scheme>;end
 *          앱이 읽는 키: code(필수), id_token, state, user(최초 로그인만)
 *  - 실패: intent://callback?error=..#Intent;package=<pkg>;scheme=<scheme>;end
 *  - 각 값은 URL 인코딩 (id_token/user에 특수문자 포함)
 */

import { NextRequest, NextResponse } from 'next/server'

const PACKAGE = process.env.APPLE_ANDROID_PACKAGE || 'com.trendsoccer.app'
const SCHEME = process.env.APPLE_ANDROID_SCHEME || 'signinwithapple'

function buildIntentUrl(params: Record<string, string | undefined | null>): string {
  const qs = Object.entries(params)
    .filter(([, v]) => v != null && v !== '')
    .map(([k, v]) => `${k}=${encodeURIComponent(v as string)}`)
    .join('&')
  // #Intent;...;end 는 Android intent 구문이므로 인코딩하지 않는다.
  return `intent://callback?${qs}#Intent;package=${PACKAGE};scheme=${SCHEME};end`
}

function redirect(location: string) {
  return new NextResponse(null, { status: 302, headers: { Location: location } })
}

function resolve(fields: {
  code?: string | null
  id_token?: string | null
  state?: string | null
  user?: string | null
  error?: string | null
}): string {
  // code가 없거나 error가 있으면 실패 — 앱은 error 키만 확인
  if (fields.error || !fields.code) {
    return buildIntentUrl({ error: fields.error || 'invalid_request' })
  }
  return buildIntentUrl({
    code: fields.code,
    id_token: fields.id_token,
    state: fields.state,
    user: fields.user,
  })
}

export async function POST(request: NextRequest) {
  try {
    const form = await request.formData()
    return redirect(
      resolve({
        code: form.get('code')?.toString(),
        id_token: form.get('id_token')?.toString(),
        state: form.get('state')?.toString(),
        user: form.get('user')?.toString(),
        error: form.get('error')?.toString(),
      })
    )
  } catch (e) {
    console.error('[Apple callback] POST parse error:', e)
    return redirect(buildIntentUrl({ error: 'callback_error' }))
  }
}

// 일부 설정/환경에서 query 로 올 경우 대비
export async function GET(request: NextRequest) {
  const sp = new URL(request.url).searchParams
  return redirect(
    resolve({
      code: sp.get('code'),
      id_token: sp.get('id_token'),
      state: sp.get('state'),
      user: sp.get('user'),
      error: sp.get('error'),
    })
  )
}
