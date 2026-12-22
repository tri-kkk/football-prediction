// app/api/cron/premium-picks/route.ts
// 프리미엄 리포트 자동 생성 Cron
// 매일 KST 18시에 한 번, 앞으로 24시간 안의 경기를 모두 분석해 확률 높은 순으로 최대 5경기를 고른다.
// 한 번 나온 픽은 지우거나 바꾸지 않는다.

import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { selectPremium } from '@/lib/premiumSelect'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

const supabase = createClient(supabaseUrl, supabaseServiceKey)

// 리그 ID 매핑 (K리그/J리그 추가)
const leagueIdMap: Record<string, number> = {
  'PL': 39,
  'PD': 140,
  'BL1': 78,
  'SA': 135,
  'FL1': 61,
  'DED': 88,
  'PPL': 94,
  'CL': 2,
  'EL': 3,
  'WC': 1,
  // 아시아 리그
  'KL1': 292,
  'K1': 292,
  'KL2': 293,
  'K2': 293,
  'J1': 98,
  'J2': 99,
  // 아메리카
  'MLS': 253,
  // 남미
  'BSA': 71,   // 브라질 세리A
  // 중국
  'CSL': 169,  // Chinese Super League
}

// 분석할 리그 코드 (K리그/J리그/MLS 추가)
const LEAGUE_CODES = [
  // 유럽
  'PL', 'PD', 'BL1', 'SA', 'FL1', 'DED',
  // 아시아
  'KL1', 'KL2', 'J1', 'J2',
  // 아메리카
  'MLS',
  // 국제대회 (월드컵 2026)
  'WC',
]

export const dynamic = 'force-dynamic'
export const maxDuration = 300

const BASE = process.env.NEXT_PUBLIC_BASE_URL || 'https://www.trendsoccer.com'

async function analyze(match: any): Promise<any | null> {
  for (let i = 0; i < 2; i++) {
    try {
      // matchId 를 보내지 않아 pick_recommendations 에는 저장되지 않는다
      const r = await fetch(`${BASE}/api/predict-v2`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ homeTeam: match.home_team, awayTeam: match.away_team, homeTeamId: match.home_team_id, awayTeamId: match.away_team_id, leagueId: leagueIdMap[match.league_code], leagueCode: match.league_code, season: String(new Date().getFullYear()) }),
        signal: AbortSignal.timeout(20000),
      })
      if (r.ok) return (await r.json()).prediction ?? null
    } catch (e) {
      console.error('Analysis error:', match.home_team, 'vs', match.away_team, (e as Error)?.message)
    }
    await new Promise((f) => setTimeout(f, 500))
  }
  return null
}

export async function GET(request: Request) {
  try {
    const now = new Date(), kst = new Date(now.getTime() + 9 * 36e5), hour = kst.getUTCHours(), validDate = kst.toISOString().slice(0, 10)
    const secret = process.env.CRON_SECRET, internal = !!secret && (request.headers.get('x-internal-secret') === secret || request.headers.get('authorization') === `Bearer ${secret}`)
    // 픽은 18시에만 나온다. 다른 시각에 다시 뽑는 것은 비밀키가 있는 호출만 할 수 있다
    if (hour < 18 || (hour > 18 && !internal)) return NextResponse.json({ success: true, skipped: 'not_pick_time', validDate })

    const { data: already, error: readError } = await supabase.from('premium_picks').select('id').eq('valid_date', validDate).limit(1)
    if (readError) throw readError
    if (already?.length) return NextResponse.json({ success: true, skipped: 'already_picked', validDate })

    const { data, error } = await supabase
      .from('match_odds_latest')
      .select('*')
      .in('league_code', LEAGUE_CODES)
      .gte('commence_time', now.toISOString())
      .lt('commence_time', new Date(now.getTime() + 24 * 36e5).toISOString())
      .order('commence_time', { ascending: true })
      .order('id', { ascending: true })
      .limit(300)
    if (error) throw error
    const matches = (data || []).filter((m) => m.match_id && !['PST', 'CANC', 'ABD', 'SUSP'].includes(m.status))
    if (!matches.length) return NextResponse.json({ success: true, message: 'No matches to analyze', validDate, analyzed: 0, picks: 0 })

    // 네 경기씩 나눠 모두 분석한다
    const analyzed: any[] = []
    for (let i = 0; i < matches.length; i += 4) {
      const part = matches.slice(i, i + 4), P = await Promise.all(part.map(analyze))
      part.forEach((m, k) => { if (P[k]) analyzed.push({ ...m, prediction: P[k] }) })
    }
    if (!analyzed.length) throw new Error(`all ${matches.length} analyses failed`)

    // 전날 이미 픽으로 나간 경기는 다시 뽑지 않는다
    const { data: used, error: usedError } = await supabase.from('premium_picks').select('match_id').in('match_id', analyzed.map((m) => String(m.match_id)))
    if (usedError) throw usedError
    const old = new Set((used || []).map((u) => String(u.match_id)))
    const picks = selectPremium(analyzed.filter((m) => !old.has(String(m.match_id))))

    if (picks.length) {
      // 분석하는 사이 다른 호출이 먼저 저장했으면 그것을 그대로 둔다
      const { data: race } = await supabase.from('premium_picks').select('id').eq('valid_date', validDate).limit(1)
      if (race?.length) return NextResponse.json({ success: true, skipped: 'already_picked', validDate })
      const { error: saveError } = await supabase.from('premium_picks').insert(picks.map((m) => ({
        match_id: String(m.match_id), home_team: m.home_team, away_team: m.away_team, home_team_id: m.home_team_id, away_team_id: m.away_team_id,
        league_code: m.league_code, commence_time: m.commence_time, home_odds: m.home_odds, draw_odds: m.draw_odds, away_odds: m.away_odds,
        prediction: m.prediction, valid_date: validDate,
      })))
      if (saveError) throw saveError
    }
    console.log(`[premium-picks] ${validDate} matches=${matches.length} analyzed=${analyzed.length} picks=${picks.length}`)
    // 누구나 부를 수 있는 주소라 어느 경기인지, 어느 쪽인지는 응답에 넣지 않는다
    return NextResponse.json({ success: true, validDate, matches: matches.length, analyzed: analyzed.length, picks: picks.length })
  } catch (error) {
    console.error('❌ Premium Picks Cron Error:', error)
    return NextResponse.json({ success: false, error: 'failed' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  return GET(request)
}
