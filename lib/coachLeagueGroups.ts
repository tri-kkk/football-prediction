// lib/coachLeagueGroups.ts
// 리그별 정확도 구분(주요/참고) — 백테스트 기준값 + 실제 채점 기록(coach_picks)을 합쳐 계산. 서버 전용.
import { supabaseAdmin } from './supabase';
import { BACKTEST_BASE, TIER_LIKELY, leagueGroup, type LeagueGroup } from './coachTier';

export interface LeagueRecord { n: number; hits: number; rate: number | null; group: LeagueGroup; liveN: number }

let _cache: { t: number; data: Record<string, LeagueRecord> } | null = null;
const TTL = 10 * 60_000;

export async function loadLeagueRecords(): Promise<Record<string, LeagueRecord>> {
  if (_cache && Date.now() - _cache.t < TTL) return _cache.data;
  const live: Record<string, [number, number]> = {};
  for (let off = 0; ; off += 1000) {
    const { data, error } = await supabaseAdmin
      .from('coach_picks').select('league,hit')
      .gte('pick_prob', TIER_LIKELY).not('hit', 'is', null)
      .range(off, off + 999);
    if (error || !data) break;
    for (const r of data) {
      const v = (live[r.league] ??= [0, 0]);
      v[0] += 1; if (r.hit) v[1] += 1;
    }
    if (data.length < 1000) break;
  }
  const out: Record<string, LeagueRecord> = {};
  for (const lg of new Set([...Object.keys(BACKTEST_BASE), ...Object.keys(live)])) {
    const [bn, bh] = BACKTEST_BASE[lg] ?? [0, 0];
    const [ln, lh] = live[lg] ?? [0, 0];
    const n = bn + ln, hits = bh + lh;
    out[lg] = { n, hits, rate: n ? hits / n : null, group: leagueGroup(n, hits), liveN: ln };
  }
  _cache = { t: Date.now(), data: out };
  return out;
}

export const groupOf = (records: Record<string, LeagueRecord>, league: string): LeagueGroup =>
  records[league]?.group ?? 'ref_small';
