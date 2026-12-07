// lib/coachTier.ts
// 공개 단계: 모델이 가장 높게 본 쪽의 확률로 나눈다(배당·시장과 무관).
// 기준은 시즌 분리 백테스트(2025·2026 시즌)로 정함 — claude/COACH_PICK_BACKTEST_20261207.md
//   strong(매우 유력) ≥ 0.72 → 적중 약 80%
//   likely(유력)      ≥ 0.65 → 0.65~0.72 구간 적중 약 64~68%
// 리그 구분(정확도 기준, 지역 아님):
//   main          주요 리그 — 픽 확률 65% 이상 픽의 적중률 ≥ 65%, 표본 ≥ 30 → 매우 유력 + 유력 공개
//   ref_low       참고 리그(정확도 낮음) — 표본 ≥ 30 인데 65% 미만 → 매우 유력만 공개
//   ref_small     참고 리그(표본 적음) — 표본 < 30 → 매우 유력만 공개
// 표본 = 백테스트 + 실제 채점 기록(coach_picks, 픽 확률 65% 이상). 기록이 쌓이면 자동으로 다시 나뉜다.
// 값을 바꿔도 coach_picks.pick_prob 가 남아 있어 과거 기록을 새 기준으로 다시 셀 수 있다.
export type Tier = 'strong' | 'likely';
export type LeagueGroup = 'main' | 'ref_low' | 'ref_small';
export const TIER_STRONG = 0.72;
export const TIER_LIKELY = 0.65;
export const GROUP_MIN_SAMPLE = 30;
/** 멤버 공개 시점: 킥오프 72시간 전부터(그 뒤 처음 기준을 넘으면 그때). 공개 순간의 픽으로 고정한다. */
export const REVEAL_HOURS = 72;
export const GROUP_MIN_RATE = 0.65;

/** 2부 리그 — 데이터는 계속 모으지만(승격팀 보정용) 코치 화면·픽에서는 뺀다. */
export const SECOND_TIER = new Set(['ELC', 'SB', 'FL2', 'BL2', 'SD', 'J2', 'KL2']);

/** 백테스트 기준값: 리그별 [픽 확률 65% 이상 경기 수, 적중 수] (2025·2026 시즌, 경기 이전 데이터만 사용). */
export const BACKTEST_BASE: Record<string, [number, number]> = {
  PL: [55, 36], PD: [81, 57], BL1: [59, 45], SA: [77, 59], FL1: [69, 47], DED: [77, 52], PPL: [77, 58],
  TSL: [62, 42], JPL: [50, 36], SPL: [51, 40], ABL: [21, 13], SSL: [13, 11], DSL: [18, 10], GSL: [45, 34],
  KL1: [9, 2], J1: [25, 16], SAL: [80, 68], CSL: [99, 65], ALG: [5, 2],
  MLS: [122, 73], LMX: [64, 44], BSA: [116, 74], ARG: [134, 79], EGY: [28, 22], RSA: [73, 49], MAR: [30, 16],
};

/** 단계별 백테스트 기준값 [경기 수, 적중 수] — 매우 유력은 2부 외 전 리그, 유력은 주요 리그만(위 공개 규칙 그대로). */
export const TIER_BASE: Record<Tier, [number, number]> = { strong: [418, 331], likely: [715, 484] }; // = coachBacktestStats
export const BACKTEST_PERIOD = '2025년 1월 ~ 2026년 12월';
export const TIER_KO: Record<Tier, string> = { strong: '매우 유력', likely: '유력' };
export const GROUP_KO: Record<LeagueGroup, string> = { main: '주요 리그', ref_low: '참고 리그 · 정확도 낮음', ref_small: '참고 리그 · 표본 적음' };

export function leagueGroup(n: number, hits: number): LeagueGroup {
  if (n < GROUP_MIN_SAMPLE) return 'ref_small';
  return hits / n >= GROUP_MIN_RATE ? 'main' : 'ref_low';
}

/** 공개 단계. 2부 리그는 공개 안 함, 참고 리그는 매우 유력만. */
export function pickTier(pickProb: number, league: string, group: LeagueGroup): Tier | null {
  if (SECOND_TIER.has(league)) return null;
  if (pickProb >= TIER_STRONG) return 'strong';
  if (pickProb >= TIER_LIKELY && group === 'main') return 'likely';
  return null;
}
