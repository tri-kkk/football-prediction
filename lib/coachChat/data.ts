// lib/coachChat/data.ts
// 코치 채팅 도구가 쓰는 DB 읽기. 요청 1건 안에서 한 번만 읽도록 메모이즈.
import { getServerSupabase } from '../mobile-auth';
import type { StatRow, BetState } from './stats';

const PICK_KO: Record<string, string> = { HOME: '홈승', DRAW: '무승부', AWAY: '원정승' };

function pickLabel(pick: string, home: string | null, away: string | null) {
  if (pick === 'HOME' && home) return `${home} 승`;
  if (pick === 'AWAY' && away) return `${away} 승`;
  return PICK_KO[pick] ?? pick;
}

export async function loadStatRows(userId: string): Promise<StatRow[]> {
  const supabase = getServerSupabase();
  const [betsRes, slipsRes] = await Promise.all([
    supabase
      .from('user_bets')
      .select('status, stake, payout, clv, bet_odds, league, signal_grade, home_team, away_team, pick, created_at, settled_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(2000),
    supabase
      .from('user_slips')
      .select('status, stake, payout, clv, combined_odds, legs_count, created_at, settled_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(1000),
  ]);
  if (betsRes.error) throw new Error(betsRes.error.message);

  const singles: StatRow[] = (betsRes.data ?? []).map((b: any) => ({
    kind: 'single',
    status: b.status as BetState,
    stake: Number(b.stake) || 0,
    payout: b.payout == null ? null : Number(b.payout),
    clv: b.clv == null ? null : Number(b.clv),
    odds: Number(b.bet_odds) || 0,
    league: b.league ?? null,
    grade: b.signal_grade ?? null,
    label: `${b.home_team ?? '?'} vs ${b.away_team ?? '?'} · ${pickLabel(b.pick, b.home_team, b.away_team)}`,
    createdAt: b.created_at,
    settledAt: b.settled_at ?? null,
  }));
  const slips: StatRow[] = (slipsRes.data ?? []).map((s: any) => ({
    kind: 'slip',
    status: s.status as BetState,
    stake: Number(s.stake) || 0,
    payout: s.payout == null ? null : Number(s.payout),
    clv: s.clv == null ? null : Number(s.clv),
    odds: Number(s.combined_odds) || 0,
    league: null,
    grade: null,
    label: `조합 ${s.legs_count}폴더`,
    createdAt: s.created_at,
    settledAt: s.settled_at ?? null,
  }));
  return [...singles, ...slips];
}

export function memo<T>(fn: () => Promise<T>): () => Promise<T> {
  let p: Promise<T> | null = null;
  return () => (p ??= fn());
}
