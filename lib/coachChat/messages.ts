// lib/coachChat/messages.ts
// 앱이 보낸 대화 기록 정리 + 모델 라우팅 (순수 함수, 테스트 대상).

export interface InMessage { role: 'user' | 'assistant'; content: string }

export const MAX_HISTORY = 20;
export const MAX_CHARS = 1000;

/**
 * 앱 입력 → Anthropic messages.
 * - 역할·문자열 검증, 길이 자르기, 최근 MAX_HISTORY 개
 * - 같은 역할 연속은 합치고, 맨 앞 assistant 는 버린다(첫 메시지는 user 여야 함)
 * - 마지막이 user 가 아니면 null
 */
export function sanitizeMessages(raw: unknown): InMessage[] | null {
  if (!Array.isArray(raw)) return null;
  const cleaned: InMessage[] = [];
  for (const m of raw.slice(-MAX_HISTORY)) {
    if (!m || typeof m !== 'object') continue;
    const role = (m as any).role;
    const content = (m as any).content;
    if ((role !== 'user' && role !== 'assistant') || typeof content !== 'string') continue;
    const text = content.trim().slice(0, MAX_CHARS);
    if (!text) continue;
    const prev = cleaned[cleaned.length - 1];
    if (prev && prev.role === role) prev.content = `${prev.content}\n${text}`;
    else cleaned.push({ role, content: text });
  }
  while (cleaned.length && cleaned[0].role !== 'user') cleaned.shift();
  if (!cleaned.length || cleaned[cleaned.length - 1].role !== 'user') return null;
  return cleaned;
}

const BET_LIKE = /(\d+(?:\.\d+)?\s*[만천]\s*원?|\d{4,}\s*원|\d\.\d{1,2})/;
const COACHING = /성적|수익|손익|ROI|적중률|CLV|습관|코칭|왜|어때|분석|연패|뱅크롤|단위|본전|만회|한\s*방|잃었|잃어|올인|복구|힘들|괴로|미치|죽겠/i;

/** 기록 문장처럼 보이고 코칭·위험 신호가 없으면 빠른 모델, 나머지는 코칭 모델(손실 만회·괴로움 표현은 항상 큰 모델). */
export function pickModel(lastUserText: string, models: { fast: string; smart: string }): string {
  return BET_LIKE.test(lastUserText) && !COACHING.test(lastUserText) ? models.fast : models.smart;
}
