// lib/coachChat/replyCache.ts
// 공용 질문 답변 재사용. "오늘 볼 만한 경기?"처럼 개인 기록과 무관한 첫 질문은
// 요금제(회원/무료)·질문별로 10분 동안 같은 답을 돌려줘 LLM 호출을 아낀다.
import { createHash } from 'crypto';
import { getServerSupabase } from '../mobile-auth';

export const REPLY_CACHE_TTL_MS = 10 * 60_000;

/** 경기·시그널만 보는 도구. 이 도구만 쓴 답이면 사용자와 무관하다. */
export const PUBLIC_TOOLS = new Set(['find_matches', 'get_match_signal']);

/** 공백·문장부호·대소문자 차이를 없앤 질문 */
export function normalizeQuestion(q: string): string {
  return q
    .toLowerCase()
    .replace(/[?!.~…,·'"“”‘’ㅋㅎㅠㅜ^]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function replyCacheKey(member: boolean, q: string, lang: 'en' | 'ko' = 'ko'): string {
  // 한국어 키는 예전과 같게(기존 캐시 유지). 영어 답은 따로 담는다.
  const prefix = `${member ? 'member' : 'free'}${lang === 'en' ? '|en' : ''}`;
  return createHash('sha256').update(`${prefix}|${normalizeQuestion(q)}`).digest('hex');
}

export async function getCachedReply(key: string): Promise<{ reply: string; cards: unknown[] } | null> {
  const since = new Date(Date.now() - REPLY_CACHE_TTL_MS).toISOString();
  const { data, error } = await getServerSupabase()
    .from('coach_chat_reply_cache')
    .select('reply, cards')
    .eq('cache_key', key)
    .gte('created_at', since)
    .maybeSingle();
  if (error || !data) return null;
  return { reply: data.reply, cards: Array.isArray(data.cards) ? data.cards : [] };
}

export async function putCachedReply(key: string, reply: string, cards: unknown[]): Promise<void> {
  const supabase = getServerSupabase();
  const { error } = await supabase
    .from('coach_chat_reply_cache')
    .upsert({ cache_key: key, reply, cards, created_at: new Date().toISOString() }, { onConflict: 'cache_key' });
  if (error) console.error('[coach-chat] reply cache put', error.message);
  // 하루 지난 캐시는 가끔 정리(쓰기 20번에 1번 꼴)
  if (Math.random() < 0.05) {
    await supabase.from('coach_chat_reply_cache').delete().lt('created_at', new Date(Date.now() - 86400_000).toISOString());
  }
}
