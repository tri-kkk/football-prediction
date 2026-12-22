// lib/pickAccess.ts
// 경기 전 프리미엄 픽을 누구에게 내려줄지 정한다.
//
// 1단계(지금): 웹과 그 밖의 호출은 프리미엄 회원만. 앱 호출은 예전처럼 내려주고 기록만 남긴다.
//   앱이 로그인 토큰을 붙여 보내는지 아직 확인되지 않아, 바로 막으면 앱 프리미엄 회원의 픽이 사라질 수 있다.
// 2단계: 앱이 토큰을 보내는 것이 확인되면 환경변수 PICKS_STRICT=1 로 앱도 프리미엄 회원만 받게 한다.
import crypto from 'crypto'
import type { NextRequest } from 'next/server'
import { viewer } from './site/viewer'

/** 앱에서 온 호출로 보이는가. User-Agent 는 꾸밀 수 있어 1단계에서만 쓴다 */
const APP = /okhttp|dart|cfnetwork|darwin|trendsoccer/i

/** 우리 서버끼리 부를 때 쓰는 값. 서버 비밀값에서 만들어 따로 설정할 것이 없다 */
const internal = () => { const k = process.env.CRON_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY; return k ? crypto.createHmac('sha256', k).update('premium-picks').digest('hex') : '' }
export const internalPickHeaders = (): Record<string, string> => ({ 'x-picks-internal': internal() })

export async function canSeePicks(req: NextRequest): Promise<boolean> {
  const key = internal()
  if (key && req.headers.get('x-picks-internal') === key) return true
  const token = /^bearer\s+\S/i.test(req.headers.get('authorization') || ''), ua = req.headers.get('user-agent') || ''
  const { tier } = await viewer(req).catch(() => ({ tier: 'guest' as const }))
  const app = token || (APP.test(ua) && !/mozilla/i.test(ua)), strict = process.env.PICKS_STRICT === '1'
  const ok = tier === 'premium' || (app && !strict)
  // 토큰이나 이메일은 남기지 않는다
  console.log(`[picks-access] from=${app ? 'app' : 'web'} token=${token ? 1 : 0} tier=${tier} allowed=${ok ? 1 : 0} ua=${ua.slice(0, 60)}`)
  return ok
}
