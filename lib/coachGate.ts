// lib/coachGate.ts
// 비회원 게이팅 공용화 — /api/coach/matches 와 AI 코치 채팅이 같은 규칙을 쓴다.
// 비회원: 리그별 최고 등급 1경기만 맛보기 공개(teaser), 나머지는 시그널·시장·모델 잠금(locked).
import type { MatchSignal } from './coachMatchService';

export function gateMatches(matches: MatchSignal[], member: boolean): MatchSignal[] {
  if (member) return matches;

  const bestId: Record<string, string> = {};
  const bestScore: Record<string, number> = {};
  for (const m of matches) {
    if (!m.signal) continue;
    const sc = m.signal.score;
    if (bestScore[m.league] === undefined || sc > bestScore[m.league]) {
      bestScore[m.league] = sc;
      bestId[m.league] = m.matchId;
    }
  }
  const teaserIds = new Set(Object.values(bestId));
  const gated = matches.map((m) =>
    teaserIds.has(m.matchId)
      ? { ...m, teaser: true }
      : { ...m, signal: null, market: null, model: { home: 0, draw: 0, away: 0 }, locked: true,
          // 단계·리그 구분은 보여 주고(목록에서 "매우 유력 · 멤버 전용"), 어느 쪽인지·확률은 가린다.
          pick: m.pick ? { ...m.pick, side: null, prob: null } : null }
  );
  // 맛보기(공개) 카드들을 맨 위로 올려 비회원에게 바로 보이게 함
  gated.sort((a, b) => (b.teaser ? 1 : 0) - (a.teaser ? 1 : 0));
  return gated;
}
