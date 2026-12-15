// app/api/coach/track-record/route.ts
// GET — 공개 성적표(로그인 불필요). 회원제라 비회원이 보는 유일한 화면 = 가입 이유를 보여 주는 곳.
//   validation: 검증 기록(백테스트) — 기준선 대비, 단계별, 연속 적중, 월별, 연도별, 확률 구간별.
//   live:       실제 공개 기록 — 킥오프 72시간 전 멤버에게 공개·고정된 픽의 채점(revealed_hit). 공개 시각 포함.
//   tiers: 기존(백테스트 + 실제 합산) — 경기 카드의 "이 단계 과거 n경기 중 n%"와 같은 숫자.
//   leagues: 검증 기록(백테스트)만 — 성적표의 '리그별 적중률'은 검증 기록 구역이라 실제 기록을 섞지 않는다.
// 두 출처는 섞지 않고 나눠서 준다(실제 기록을 검증 기록처럼 보이게 하지 않기 위해).
import { NextRequest, NextResponse } from 'next/server';
import { coachLang, localizeTeamNames, type CoachLang } from '@/lib/coachLang';
import { supabaseAdmin } from '@/lib/supabase';
import { loadRecords } from '@/lib/coachLeagueGroups';
import { BACKTEST_BASE, BACKTEST_PERIOD, SECOND_TIER, TIER_STRONG, TIER_LIKELY, REVEAL_HOURS, leagueGroup, type Tier } from '@/lib/coachTier';
import { BACKTEST_STATS } from '@/lib/coachBacktestStats';
import { LEAGUES } from '@/lib/ksmModel';

export const dynamic = 'force-dynamic';

interface LiveRow {
  match_id: string; league: string; kickoff: string; home: string; away: string;
  revealed_at: string; revealed_pick: string; revealed_prob: number; revealed_tier: Tier;
  revealed_hit: boolean | null; result: string | null; home_score: number | null; away_score: number | null;
}

async function liveRows(): Promise<LiveRow[]> {
  const out: LiveRow[] = [];
  for (let off = 0; ; off += 1000) {
    const { data, error } = await supabaseAdmin
      .from('coach_picks')
      .select('match_id,league,kickoff,home,away,revealed_at,revealed_pick,revealed_prob,revealed_tier,revealed_hit,result,home_score,away_score')
      .not('revealed_at', 'is', null).not('settled_at', 'is', null)
      .order('kickoff', { ascending: false })
      .range(off, off + 999);
    if (error || !data) break;
    out.push(...(data as LiveRow[]));
    if (data.length < 1000) break;
  }
  return out;
}

function liveSummary(rows: LiveRow[]) {
  const graded = rows.filter((r) => r.revealed_hit != null); // 최신순
  const nh = (xs: LiveRow[]) => ({ n: xs.length, hits: xs.filter((r) => r.revealed_hit).length });
  let current = 0;
  for (const r of graded) { if (r.revealed_hit) current++; else break; }
  let longest = 0, run = 0;
  for (const r of [...graded].reverse()) { run = r.revealed_hit ? run + 1 : 0; longest = Math.max(longest, run); }
  const byMonth = new Map<string, [number, number]>();
  for (const r of graded) {
    const k = r.kickoff.slice(0, 7);
    const v = byMonth.get(k) ?? [0, 0];
    v[0]++; if (r.revealed_hit) v[1]++;
    byMonth.set(k, v);
  }
  const hours = graded.map((r) => (new Date(r.kickoff).getTime() - new Date(r.revealed_at).getTime()) / 3600_000);
  return {
    since: graded.length ? graded[graded.length - 1].kickoff : null,
    all: nh(graded),
    strong: nh(graded.filter((r) => r.revealed_tier === 'strong')),
    likely: nh(graded.filter((r) => r.revealed_tier === 'likely')),
    streak: { current, longest },
    monthly: [...byMonth.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([m, [n, h]]) => [m, n, h]),
    avgHoursBefore: hours.length ? Math.round(hours.reduce((a, b) => a + b, 0) / hours.length) : null,
  };
}

/** 검증 기록의 사람이 읽는 문구(기간·구간 이름)만 언어에 맞게. 숫자는 그대로. */
function validationFor(lang: CoachLang) {
  if (lang !== 'en') return BACKTEST_STATS;
  return {
    ...BACKTEST_STATS,
    period: 'Jan 2025 – Dec 2026',
    bands: BACKTEST_STATS.bands.map((b) => ({ ...b, label: b.label.replace(/\s*이상$/, '+') })),
  };
}

export async function GET(req: NextRequest) {
  const lang = coachLang(req);
  try {
    const [rec, rows] = await Promise.all([loadRecords(), liveRows()]);
    const leagues = Object.keys(LEAGUES)
      .filter((c) => !SECOND_TIER.has(c) && BACKTEST_BASE[c])
      .map((c) => {
        const [n, hits] = BACKTEST_BASE[c];
        return { code: c, n, hits, rate: n ? hits / n : null, group: leagueGroup(n, hits), liveN: 0 };
      })
      .sort((a, b) => (b.rate ?? 0) - (a.rate ?? 0));
    const since = Date.now() - 14 * 86400_000;
    return NextResponse.json(await localizeTeamNames({
      backtestPeriod: lang === 'en' ? validationFor(lang).period : BACKTEST_PERIOD,
      thresholds: { strong: TIER_STRONG, likely: TIER_LIKELY },
      revealHours: REVEAL_HOURS,
      validation: validationFor(lang),
      live: liveSummary(rows),
      tiers: rec.tiers,
      leagues,
      // 최근 14일 실제 공개 픽 결과(틀린 것 포함). 공개 시각 = 결과를 보고 넣은 게 아니라는 증거.
      recent: rows.filter((r) => new Date(r.kickoff).getTime() >= since).slice(0, 80).map((r) => ({
        matchId: r.match_id, league: r.league, kickoff: r.kickoff, home: r.home, away: r.away,
        pick: r.revealed_pick, prob: Number(r.revealed_prob), tier: r.revealed_tier,
        revealedAt: r.revealed_at,
        hoursBefore: Math.round((new Date(r.kickoff).getTime() - new Date(r.revealed_at).getTime()) / 3600_000),
        result: r.result, hit: r.revealed_hit,
        score: r.home_score != null ? `${r.home_score}-${r.away_score}` : null,
      })),
    }, lang));
  } catch (e: any) {
    return NextResponse.json({ error: e?.message ?? 'failed' }, { status: 500 });
  }
}
