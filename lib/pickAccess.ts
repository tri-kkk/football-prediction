// lib/pickAccess.ts
// 경기 전 프리미엄 픽을 누구에게 내려줄지 정한다.
//
// - 웹과 그 밖의 호출: 프리미엄 회원(48시간 체험 포함)만.
// - 앱 새 버전(?v=2): 웹과 같은 규칙. 토큰이 만료됐거나 잘못됐으면 401 로 다시 로그인하게 한다.
// - 앱 예전 버전(v 없음): 잠금 응답을 읽지 못하고, 만료된 토큰을 계속 보내므로 예전처럼 모두 내려준다.
//   새 버전으로 강제 업데이트한 뒤 환경변수 PICKS_STRICT=1 로 막는다.
import crypto from 'crypto'
import type { NextRequest } from 'next/server'
import { getMobileSession } from './mobile-auth'
import { viewer } from './site/viewer'

/** 앱에서 온 호출로 보이는가. User-Agent 는 꾸밀 수 있어 예전 버전 예외에만 쓴다 */
const APP = /okhttp|dart|cfnetwork|darwin|trendsoccer/i

/** 우리 서버끼리 부를 때 쓰는 값. 서버 비밀값에서 만들어 따로 설정할 것이 없다 */
const internal = () => { const k = process.env.CRON_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY; return k ? crypto.createHmac('sha256', k).update('premium-picks').digest('hex') : '' }
export const internalPickHeaders = (): Record<string, string> => ({ 'x-picks-internal': internal() })

/** ok 모두 볼 수 있음, locked 경기 정보만, expired 토큰을 보냈지만 쓸 수 없음(v=2 에서만) */
export async function pickAccess(req: NextRequest): Promise<'ok' | 'locked' | 'expired'> {
  const key = internal()
  if (key && req.headers.get('x-picks-internal') === key) return 'ok'
  const token = /^bearer\s+\S/i.test(req.headers.get('authorization') || ''), ua = req.headers.get('user-agent') || '', v2 = req.nextUrl.searchParams.get('v') === '2'
  const good = token && !!(await getMobileSession(req)), { tier } = await viewer(req).catch(() => ({ tier: 'guest' as const }))
  const app = token || (APP.test(ua) && !/mozilla/i.test(ua)), strict = process.env.PICKS_STRICT === '1'
  const out = tier === 'premium' ? 'ok' : v2 ? (token && !good ? 'expired' : 'locked') : app && !strict ? 'ok' : 'locked'
  // 토큰이나 이메일은 남기지 않는다
  console.log(`[picks-access] from=${app ? 'app' : 'web'} v=${v2 ? 2 : 1} token=${token ? (good ? 'valid' : 'bad') : 'none'} tier=${tier} result=${out} ua=${ua.slice(0, 60)}`)
  return out
}
