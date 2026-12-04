// lib/coachChat/fastBet.ts
// 말로 기록의 "빠른 길": 문장에서 팀·배당·금액이 확실히 읽히면 LLM 없이 바로 확인 카드를 만든다.
// 원가 0, 응답 즉시, 결과가 항상 같다. 조금이라도 애매하면(별칭·두 경기·범위 밖 배당·'패' 등) null → LLM 으로 넘긴다.
// 앱의 bet_text_parser.dart 와 같은 규칙.

export type FastPick = 'HOME' | 'DRAW' | 'AWAY';

export interface ParsedBet { odds: number | null; stake: number | null; pick: FastPick | null; strayDecimal: boolean }

const MAN = /(\d+(?:\.\d+)?)\s*만(?:\s*(\d+)\s*천)?\s*원?/;
const CHUN = /(\d+)\s*천\s*원?/;
const WON = /(\d{3,})\s*원/;
const ODDS = /(?<![\d.])(\d{1,3}\.\d{1,2})(?![\d.])(?!\s*[만천])/g;
const DRAW = /무승부|(?:^|\s)무(?=\s|에|$)/;

export function parseBet(input: string): ParsedBet {
  const t = input.replace(/,/g, '');
  let stake: number | null = null;
  const man = t.match(MAN);
  if (man) stake = Number(man[1]) * 10000 + (man[2] ? Number(man[2]) * 1000 : 0);
  else {
    const chun = t.match(CHUN);
    if (chun) stake = Number(chun[1]) * 1000;
    else {
      const w = t.match(WON);
      if (w) stake = Number(w[1]);
    }
  }

  let odds: number | null = null;
  let strayDecimal = false;
  for (const m of t.matchAll(ODDS)) {
    const v = Number(m[1]);
    if (v >= 1.01 && v <= 1000) { odds ??= v; } else strayDecimal = true;
  }

  let pick: FastPick | null = null;
  if (DRAW.test(t)) pick = 'DRAW';
  else if (t.includes('원정')) pick = 'AWAY';
  else if (t.includes('홈')) pick = 'HOME';

  return { odds, stake: stake ? Math.round(stake) : null, pick, strayDecimal };
}

/** 빠른 길로 처리해도 되는 문장인가(경기 판정 전 단계) */
export function fastBetEligible(text: string, p: ParsedBet): boolean {
  if (p.strayDecimal) return false;                       // 0.9 같은 범위 밖 배당 → LLM 이 설명
  if (p.odds == null && p.stake == null) return false;    // 숫자가 없으면 기록 의도가 불확실
  if (/패|아니|말고|취소|어때|\?|할까|될까|왜/.test(text)) return false; // 부정·질문·취소
  return true;
}

export interface MatchLite { matchId: string; home: string; away: string }

const norm = (s: string) => s.replace(/\s+/g, '').toLowerCase();

/** 문장에 팀 이름이 그대로 들어간 경기가 정확히 하나일 때만 경기와 픽을 돌려준다. */
export function resolveMatch(text: string, matches: MatchLite[], hint: FastPick | null): { matchId: string; pick: FastPick } | null {
  const t = norm(text);
  const hits = matches
    .map((m) => ({ m, h: t.includes(norm(m.home)), a: t.includes(norm(m.away)) }))
    .filter((x) => x.h || x.a);
  if (hits.length !== 1) return null;
  const { m, h, a } = hits[0];
  if (hint) return { matchId: m.matchId, pick: hint };
  if (h && a) return null;                                 // 두 팀 다 말했는데 픽 힌트 없음
  return { matchId: m.matchId, pick: h ? 'HOME' : 'AWAY' };
}

const won = (n: number) => `${n.toLocaleString('ko-KR')}원`;

/** 빠른 길 답변 문장(해요체, 숫자는 전부 draft_bet 결과에서) */
export function fastBetReply(d: {
  home: string; away: string; pick: FastPick; betOdds: number | null; stake: number;
  oddsFromUser: boolean; stakeFromUnit: boolean; currentOdds: number | null;
  warnings: string[]; canSave: boolean;
}): string {
  const pickKo = d.pick === 'HOME' ? `${d.home} 승` : d.pick === 'AWAY' ? `${d.away} 승` : '무승부';
  const lines = [
    `${d.home} vs ${d.away}, ${pickKo}${d.betOdds != null ? ` 배당 ${d.betOdds}` : ''}, ${won(d.stake)}으로 확인 카드를 띄웠어요. 맞으면 카드에서 저장을 눌러 주세요.`,
  ];
  const notes: string[] = [];
  if (!d.oddsFromUser && d.betOdds != null) notes.push('배당은 지금 배당으로 채웠어요');
  if (d.stakeFromUnit) notes.push('금액은 설정한 단위 베팅으로 채웠어요');
  if (notes.length) lines.push(`${notes.join(', ')}.`);
  if (d.oddsFromUser && d.currentOdds && d.betOdds && Math.abs(d.betOdds - d.currentOdds) / d.currentOdds > 0.15) {
    lines.push(`참고로 지금 배당은 ${d.currentOdds}예요.`);
  }
  if (d.warnings.length) lines.push('', ...d.warnings);
  if (!d.canSave) lines.push('', '기록 저장은 TrendCoach 멤버십 전용이에요.');
  return lines.join('\n');
}
