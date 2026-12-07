// app/api/coach/track-record/route.ts
// GET — 공개 성적표(로그인 불필요): 단계별 적중률, 리그별 정확도 구분, 최근 7일 공개 픽 결과.
// 숫자는 백테스트 기준값 + 실제 채점 기록(coach_picks). 실제 기록 수(liveN)를 같이 줘서 화면이 출처를 나눠 보여 준다.
import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { loadRecords } from '@/lib/coachLeagueGroups';
import { BACKTEST_PERIOD, SECOND_TIER, TIER_STRONG, TIER_LIKELY } from '@/lib/coachTier';
import { LEAGUES } from '@/lib/ksmModel';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const rec = await loadRecords();
    const since = new Date(Date.now() - 7 * 86400_000).toISOString();
    const { data: recent } = await supabaseAdmin
      .from('coach_picks')
      .select('match_id,league,kickoff,home,away,pick,tier,result,hit,home_score,away_score')
      .not('tier', 'is', null).not('settled_at', 'is', null).gte('kickoff', since)
      .order('kickoff', { ascending: false }).limit(60);
    const leagues = Object.keys(LEAGUES)
      .filter((c) => !SECOND_TIER.has(c) && rec.leagues[c])
      .map((c) => ({ code: c, ...rec.leagues[c] }))
      .sort((a, b) => (b.rate ?? 0) - (a.rate ?? 0));
    return NextResponse.json({
      backtestPeriod: BACKTEST_PERIOD,
      thresholds: { strong: TIER_STRONG, likely: TIER_LIKELY },
      tiers: rec.tiers,
      leagues,
      recent: (recent || []).map((r) => ({
        matchId: r.match_id, league: r.league, kickoff: r.kickoff, home: r.home, away: r.away,
        pick: r.pick, tier: r.tier, result: r.result, hit: r.hit, score: r.home_score != null ? `${r.home_score}-${r.away_score}` : null,
      })),
    });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message ?? 'failed' }, { status: 500 });
  }
}
