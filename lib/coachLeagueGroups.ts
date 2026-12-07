// lib/coachLeagueGroups.ts
// 픽 성적 집계 — 백테스트 기준값 + 실제 채점 기록(coach_picks). 서버 전용.
//   leagues: 리그별 정확도 구분(주요/참고). 픽 확률 65% 이상 경기 전부(공개 여부 무관)로 센다.
//   tiers:   단계별(매우 유력·유력) 적중률. 멤버에게 실제로 공개(고정)된 픽만, 고정 픽 기준 채점(revealed_hit)으로 센다.
import { supabaseAdmin } from './supabase';
import { BACKTEST_BASE, TIER_BASE, TIER_LIKELY, leagueGroup, type LeagueGroup, type Tier } from './coachTier';

export interface LeagueRecord { n: number; hits: number; rate: number | null; group: LeagueGroup; liveN: number }
export interface TierRecord { n: number; hits: number; rate: number | null; liveN: number; liveHits: number }
export interface Records { leagues: Record<string, LeagueRecord>; tiers: Record<Tier, TierRecord> }

let _cache: { t: number; data: Records } | null = null;
const TTL = 10 * 60_000;

async function revealedRows(): Promise<{ revealed_tier: Tier; revealed_hit: boolean }[]> {
  const out: any[] = [];
  for (let off = 0; ; off += 1000) {
    const { data, error } = await supabaseAdmin
      .from('coach_picks').select('revealed_tier,revealed_hit')
      .not('revealed_tier', 'is', null).not('revealed_hit', 'is', null)
      .range(off, off + 999);
    if (error || !data) break;
    out.push(...data);
    if (data.length < 1000) break;
  }
  return out;
}

async function settledRows(): Promise<{ league: string; tier: Tier | null; pick_prob: number; hit: boolean }[]> {
  const out: any[] = [];
  for (let off = 0; ; off += 1000) {
    const { data, error } = await supabaseAdmin
      .from('coach_picks').select('league,tier,pick_prob,hit')
      .gte('pick_prob', TIER_LIKELY).not('hit', 'is', null)
      .range(off, off + 999);
    if (error || !data) break;
    out.push(...data);
    if (data.length < 1000) break;
  }
  return out;
}

export async function loadRecords(): Promise<Records> {
  if (_cache && Date.now() - _cache.t < TTL) return _cache.data;
  const [rows, revRows] = await Promise.all([settledRows(), revealedRows()]);
  const liveL: Record<string, [number, number]> = {};
  const liveT: Record<Tier, [number, number]> = { strong: [0, 0], likely: [0, 0] };
  for (const r of rows) {
    const v = (liveL[r.league] ??= [0, 0]);
    v[0] += 1; if (r.hit) v[1] += 1;
  }
  for (const r of revRows) { liveT[r.revealed_tier][0] += 1; if (r.revealed_hit) liveT[r.revealed_tier][1] += 1; }
  const leagues: Record<string, LeagueRecord> = {};
  for (const lg of new Set([...Object.keys(BACKTEST_BASE), ...Object.keys(liveL)])) {
    const [bn, bh] = BACKTEST_BASE[lg] ?? [0, 0];
    const [ln, lh] = liveL[lg] ?? [0, 0];
    const n = bn + ln, hits = bh + lh;
    leagues[lg] = { n, hits, rate: n ? hits / n : null, group: leagueGroup(n, hits), liveN: ln };
  }
  const tiers = {} as Record<Tier, TierRecord>;
  for (const t of ['strong', 'likely'] as Tier[]) {
    const [bn, bh] = TIER_BASE[t];
    const [ln, lh] = liveT[t];
    const n = bn + ln, hits = bh + lh;
    tiers[t] = { n, hits, rate: n ? hits / n : null, liveN: ln, liveHits: lh };
  }
  const data = { leagues, tiers };
  _cache = { t: Date.now(), data };
  return data;
}

/** 리그별 구분만(크론 스냅샷용). */
export async function loadLeagueRecords(): Promise<Record<string, LeagueRecord>> {
  return (await loadRecords()).leagues;
}

export const groupOf = (records: Record<string, LeagueRecord>, league: string): LeagueGroup =>
  records[league]?.group ?? 'ref_small';
