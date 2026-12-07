// lib/coachReveal.ts
// 공개 고정 — 멤버에게 보이는 픽은 coach_picks 의 revealed_* (킥오프 72시간 전 공개 순간 값)이다.
// 실시간 모델(getMatchesWithSignals)은 계속 다시 계산되지만, 화면·담기·AI 코치·성적표는 고정 값만 쓴다.
// 비회원에게는 다가오는 픽을 하나도 보여 주지 않는다(성적표만 공개).
import { supabaseAdmin } from './supabase';
import { getMatchesWithSignals, getMatchSignal, type MatchSignal } from './coachMatchService';
import { loadRecords } from './coachLeagueGroups';
import { REVEAL_HOURS, type Tier } from './coachTier';
import type { Pick } from './coachSignal';

export interface RevealedPick {
  side: Pick; prob: number; tier: Tier;
  model: { home: number; draw: number; away: number } | null;
  revealedAt: string;
}

let _cache: { t: number; data: Map<string, RevealedPick> } | null = null;
const TTL = 60_000;

/** 시작 전·공개된 픽(고정 값). 60초 캐시. */
export async function loadRevealed(): Promise<Map<string, RevealedPick>> {
  if (_cache && Date.now() - _cache.t < TTL) return _cache.data;
  const { data, error } = await supabaseAdmin
    .from('coach_picks')
    .select('match_id,revealed_at,revealed_pick,revealed_prob,revealed_tier,revealed_model')
    .not('revealed_at', 'is', null)
    .gt('kickoff', new Date(Date.now() - 3 * 3600_000).toISOString())
    .limit(2000);
  if (error) throw new Error(`loadRevealed: ${error.message}`);
  const map = new Map<string, RevealedPick>();
  for (const r of data || []) {
    if (!r.revealed_pick || r.revealed_prob == null || !r.revealed_tier) continue;
    map.set(String(r.match_id), {
      side: r.revealed_pick as Pick, prob: Number(r.revealed_prob), tier: r.revealed_tier as Tier,
      model: r.revealed_model ?? null, revealedAt: r.revealed_at,
    });
  }
  _cache = { t: Date.now(), data: map };
  return map;
}

export const revealAtOf = (kickoff: string) => new Date(new Date(kickoff).getTime() - REVEAL_HOURS * 3600_000).toISOString();

/** 경기 하나에 고정 픽을 입힌다. 공개 전이면 픽을 비우고 revealAt 을 단다. */
export function withReveal(m: MatchSignal, rev: RevealedPick | undefined, tierStats?: Record<Tier, { n: number; rate: number | null }>): MatchSignal {
  if (!rev) {
    return { ...m, pick: m.pick ? { ...m.pick, side: null, prob: null, tier: null, tierN: null, tierRate: null } : null, revealedAt: null, revealAt: revealAtOf(m.kickoff) };
  }
  const ts = tierStats?.[rev.tier];
  return {
    ...m,
    model: rev.model ?? m.model,
    pick: { side: rev.side, prob: rev.prob, tier: rev.tier, group: m.pick?.group ?? 'ref_small', tierN: ts?.n ?? m.pick?.tierN ?? null, tierRate: ts?.rate ?? m.pick?.tierRate ?? null },
    revealedAt: rev.revealedAt,
    revealAt: null,
  };
}

/** 멤버에게 보이는 다가오는 경기: 공개된(고정) 픽만, 킥오프 순. */
export async function getPublishedMatches(): Promise<MatchSignal[]> {
  const [all, rev, rec] = await Promise.all([
    getMatchesWithSignals('ALL'), loadRevealed(), loadRecords().catch(() => null),
  ]);
  const now = Date.now();
  return all
    .filter((m) => new Date(m.kickoff).getTime() > now && rev.has(m.matchId))
    .map((m) => withReveal(m, rev.get(m.matchId), rec?.tiers));
}

/** 다음 공개 예정 시각(현재 모델 기준으로 공개 단계인 미공개 경기 중 가장 이른 것의 킥오프 − 72시간). 없으면 null. */
export async function nextRevealAt(): Promise<string | null> {
  const { data } = await supabaseAdmin
    .from('coach_picks').select('kickoff')
    .not('tier', 'is', null).is('revealed_at', null).gt('kickoff', new Date().toISOString())
    .order('kickoff', { ascending: true }).limit(1);
  const k = data?.[0]?.kickoff;
  if (!k) return null;
  const at = revealAtOf(k);
  return new Date(at).getTime() < Date.now() ? new Date().toISOString() : at;
}

/** 경기 하나(상세·담기용): 고정 픽 또는 공개 전 표시. */
export async function getPublishedMatch(matchId: string): Promise<MatchSignal | null> {
  const [m, rev, rec] = await Promise.all([getMatchSignal(matchId), loadRevealed(), loadRecords().catch(() => null)]);
  if (!m) return null;
  return withReveal(m, rev.get(String(matchId)), rec?.tiers);
}
