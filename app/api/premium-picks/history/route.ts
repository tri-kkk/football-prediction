// app/api/premium-picks/history/route.ts
// 프리미엄 리포트 히스토리 조회 API (적중 통계용)

import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

const supabase = createClient(supabaseUrl, supabaseServiceKey)

export async function GET() {
  try {
    // 전체 히스토리 조회 (기간 제한 없음 — 적중률 표본 최대화)
    // 인증 없는 공개 API 라서 결과가 나온 픽만 내려준다(진행 전 프리미엄 픽 노출 방지)
    const { data: picks, error } = await supabase
      .from('premium_picks')
      .select('*')
      .in('result', ['WIN', 'LOSE'])
      .order('commence_time', { ascending: false })
    
    if (error) {
      console.error('Error fetching premium picks history:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }
    
    // 통계 계산 - result 사용
    const settled = picks?.filter(p => p.result === 'WIN' || p.result === 'LOSE') || []
    const wins = settled.filter(p => p.result === 'WIN').length
    const losses = settled.filter(p => p.result === 'LOSE').length
    const total = wins + losses
    const accuracy = total > 0 ? Math.round((wins / total) * 100) : 0
    
    // 연승 계산
    let streak = 0
    const sortedPicks = [...settled].sort((a, b) => 
      new Date(b.commence_time).getTime() - new Date(a.commence_time).getTime()
    )
    
    for (const pick of sortedPicks) {
      if (pick.result === 'WIN') {
        streak++
      } else {
        break
      }
    }
    
    // 🌐 한글 팀명(team_id→korean_name) — team_translations 기준으로 보강
    const teamIds = Array.from(
      new Set(
        (picks || [])
          .flatMap((p: any) => [p.home_team_id, p.away_team_id])
          .filter((x: any) => x != null)
          .map(Number),
      ),
    )
    const koMap = new Map<number, string>()
    if (teamIds.length > 0) {
      const { data: trans } = await supabase
        .from('team_translations')
        .select('team_id,korean_name')
        .in('team_id', teamIds)
      for (const t of trans || []) {
        if (t?.team_id != null && t?.korean_name) koMap.set(Number(t.team_id), t.korean_name)
      }
    }
    // 한글 없으면 null (앱이 영문으로 폴백)
    const koFor = (id: any): string | null => (id != null && koMap.get(Number(id))) || null

    // D10: 축구·야구 카드 통일용 camelCase 별칭 부여 (raw 필드도 유지 — 하위호환)
    const mappedPicks = (picks || []).map((p: any) => ({
      ...p,
      matchId: p.match_id,
      league: p.league_code,
      homeTeam: p.home_team,
      awayTeam: p.away_team,
      // 🌐 한글 팀명 (snake + camel 둘 다 — 앱 호환)
      home_team_ko: koFor(p.home_team_id),
      away_team_ko: koFor(p.away_team_id),
      homeTeamKo: koFor(p.home_team_id),
      awayTeamKo: koFor(p.away_team_id),
      homeScore: p.actual_home_score,
      awayScore: p.actual_away_score,
      homeTeamLogo: p.home_team_id ? `https://media.api-sports.io/football/teams/${p.home_team_id}.png` : null,  // D11
      awayTeamLogo: p.away_team_id ? `https://media.api-sports.io/football/teams/${p.away_team_id}.png` : null,  // D11
      predicted: (p.prediction?.recommendation?.pick ?? null)?.toLowerCase?.() ?? null,
      date: p.commence_time,
    }))

    return NextResponse.json({
      success: true,
      picks: mappedPicks,
      stats: {
        total,
        wins,
        losses,
        accuracy,
        streak,
        pending: picks?.filter(p => p.result === null || p.result === 'PENDING').length || 0
      }
    })
    
  } catch (error: any) {
    console.error('Premium picks history API error:', error)
    return NextResponse.json({ 
      success: false, 
      error: error.message 
    }, { status: 500 })
  }
}
