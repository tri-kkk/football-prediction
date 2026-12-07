// lib/coachTier.ts
// 공개 단계: 모델이 가장 높게 본 쪽의 확률로 나눈다(배당·시장과 무관).
// 기준은 시즌 분리 백테스트(2025·2026 시즌)로 정함 — claude/COACH_PICK_BACKTEST_20261207.md
//   유럽 1부 14 + 아시아 주요 5개 리그 기준
//   strong(매우 유력) ≥ 0.72 → 적중 약 80%, 주 3경기 안팎
//   likely(유력)      ≥ 0.65 → 0.65~0.72 구간 적중 약 68%, 주 7경기 안팎
// 값을 바꿔도 coach_picks.pick_prob 가 남아 있어 과거 기록을 새 기준으로 다시 셀 수 있다.
export type Tier = 'strong' | 'likely';
export const TIER_STRONG = 0.72;
export const TIER_LIKELY = 0.65;

/** 2부 리그 — 데이터는 계속 모으지만(승격팀 보정용) 코치 화면·픽에서는 뺀다. */
export const SECOND_TIER = new Set(['ELC', 'SB', 'FL2', 'BL2', 'SD', 'J2', 'KL2']);

/** 픽(매우 유력·유력)을 공개하는 리그: 유럽 1부 + 아시아 주요 리그. */
export const PICK_LEAGUES = new Set([
  'PL', 'PD', 'BL1', 'SA', 'FL1', 'DED', 'PPL', 'TSL', 'JPL', 'SPL', 'ABL', 'SSL', 'DSL', 'GSL',
  'KL1', 'J1', 'SAL', 'CSL', 'ALG',
]);

export function pickTier(pickProb: number, league: string): Tier | null {
  if (!PICK_LEAGUES.has(league)) return null;
  if (pickProb >= TIER_STRONG) return 'strong';
  if (pickProb >= TIER_LIKELY) return 'likely';
  return null;
}
