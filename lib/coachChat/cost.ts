// lib/coachChat/cost.ts
// 모델별 토큰 단가(USD / 100만 토큰) — https://platform.claude.com/docs/en/about-claude/pricing (2026-12 확인)
// 원가 측정용. 단가가 바뀌면 여기만 고친다.

export interface Usage {
  input: number;        // 캐시가 아닌 기본 입력
  cacheRead: number;    // 캐시에서 읽은 입력 (기본 입력의 0.1배)
  cacheWrite: number;   // 캐시에 새로 쓴 입력 (5분 캐시, 1.25배)
  output: number;
}

const PRICES: Array<{ match: RegExp; input: number; cacheWrite: number; cacheRead: number; output: number }> = [
  { match: /haiku/i, input: 1, cacheWrite: 1.25, cacheRead: 0.1, output: 5 },
  { match: /sonnet/i, input: 3, cacheWrite: 3.75, cacheRead: 0.3, output: 15 },
  { match: /opus/i, input: 5, cacheWrite: 6.25, cacheRead: 0.5, output: 25 },
];

export function costUsd(model: string, u: Usage): number {
  const p = PRICES.find((x) => x.match.test(model)) ?? PRICES[1];
  return (u.input * p.input + u.cacheWrite * p.cacheWrite + u.cacheRead * p.cacheRead + u.output * p.output) / 1_000_000;
}

export const emptyUsage = (): Usage => ({ input: 0, cacheRead: 0, cacheWrite: 0, output: 0 });
