// lib/coachTier.ts
// 공개 단계: 모델이 가장 높게 본 쪽의 확률로 나눈다(배당·시장과 무관).
// 기준은 시즌 분리 백테스트(2025·2026 시즌, 33개 리그)로 정함 — claude/COACH_PICK_BACKTEST_20261207.md
//   strong(매우 유력) ≥ 0.72 → 적중 약 78%, 주 4~5경기
//   likely(유력)      ≥ 0.65 → 0.65~0.72 구간 적중 약 62%, 주 10경기 안팎
// 값을 바꿔도 coach_picks.pick_prob 가 남아 있어 과거 기록을 새 기준으로 다시 셀 수 있다.
export type Tier = 'strong' | 'likely';
export const TIER_STRONG = 0.72;
export const TIER_LIKELY = 0.65;

export function pickTier(pickProb: number): Tier | null {
  if (pickProb >= TIER_STRONG) return 'strong';
  if (pickProb >= TIER_LIKELY) return 'likely';
  return null;
}
