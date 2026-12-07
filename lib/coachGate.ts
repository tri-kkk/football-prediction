// lib/coachGate.ts
// 회원제: 다가오는 경기 픽은 멤버만 본다. 비회원에게는 0경기(성적표만 공개).
// 배당·시장 확률은 회원·비회원 모두 응답에서 뺀다(publicView).
import type { MatchSignal } from './coachMatchService';

const NO_ODDS = { home: null, draw: null, away: null };
/** 앱·웹으로 내보내는 경기에서 배당·시장 확률을 지운다(내부 계산은 원본을 쓴다). */
export function publicView<T extends { market?: unknown; odds?: unknown }>(m: T): T {
  return { ...m, market: null, odds: NO_ODDS };
}

export function gateMatches(matches: MatchSignal[], member: boolean): MatchSignal[] {
  return member ? matches : [];
}
