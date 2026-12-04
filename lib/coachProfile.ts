// lib/coachProfile.ts
// 코치 프로필(단위 베팅·뱅크롤·일 손실 한도) — sql/trendcoach_007_coach_chat.sql 의 coach_profiles.
import { getServerSupabase } from './mobile-auth';

export interface CoachProfile {
  unitStake: number;
  bankroll: number | null;
  dailyLossLimit: number | null;
  saved: boolean; // false = 아직 저장 안 함(기본값)
}

/** 웹 BetSheet 의 localStorage 기본값(coach_unit)과 동일 */
export const DEFAULT_UNIT_STAKE = 15000;

const MAX_WON = 1_000_000_000;

export async function getCoachProfile(userId: string): Promise<CoachProfile> {
  const { data } = await getServerSupabase()
    .from('coach_profiles')
    .select('unit_stake, bankroll, daily_loss_limit')
    .eq('user_id', userId)
    .maybeSingle();
  if (!data) return { unitStake: DEFAULT_UNIT_STAKE, bankroll: null, dailyLossLimit: null, saved: false };
  return {
    unitStake: Number(data.unit_stake) || DEFAULT_UNIT_STAKE,
    bankroll: data.bankroll == null ? null : Number(data.bankroll),
    dailyLossLimit: data.daily_loss_limit == null ? null : Number(data.daily_loss_limit),
    saved: true,
  };
}

export type ProfilePatch = Partial<Pick<CoachProfile, 'unitStake' | 'bankroll' | 'dailyLossLimit'>>;

/** PUT 본문 검증. unitStake 는 양수, bankroll·dailyLossLimit 는 양수 또는 null(해제). */
export function validateProfilePatch(body: unknown): { ok: true; patch: ProfilePatch } | { ok: false; error: string } {
  if (!body || typeof body !== 'object') return { ok: false, error: 'JSON 객체가 필요해요' };
  const b = body as Record<string, unknown>;
  const patch: ProfilePatch = {};
  const won = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v > 0 && v <= MAX_WON;

  if ('unitStake' in b) {
    if (!won(b.unitStake)) return { ok: false, error: '단위 베팅은 양수(원)로 입력해 주세요' };
    patch.unitStake = Math.round(b.unitStake as number);
  }
  for (const key of ['bankroll', 'dailyLossLimit'] as const) {
    if (!(key in b)) continue;
    const v = b[key];
    if (v === null) patch[key] = null;
    else if (won(v)) patch[key] = Math.round(v as number);
    else return { ok: false, error: `${key === 'bankroll' ? '뱅크롤' : '일 손실 한도'}는 양수(원) 또는 null 이에요` };
  }
  if (!Object.keys(patch).length) return { ok: false, error: '바꿀 값이 없어요' };
  return { ok: true, patch };
}

export async function saveCoachProfile(userId: string, patch: ProfilePatch): Promise<CoachProfile> {
  const current = await getCoachProfile(userId);
  const next = { ...current, ...patch };
  const { error } = await getServerSupabase()
    .from('coach_profiles')
    .upsert({
      user_id: userId,
      unit_stake: next.unitStake,
      bankroll: next.bankroll,
      daily_loss_limit: next.dailyLossLimit,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'user_id' });
  if (error) throw new Error(error.message);
  return { ...next, saved: true };
}
