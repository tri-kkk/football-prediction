// lib/coachChat/usage.ts
// 요금제별 일 메시지 한도 (KST 자정 초기화). 수치는 베타 원가 측정 뒤 env 로 조정한다.
import { getServerSupabase } from '../mobile-auth';

export const CHAT_LIMITS = {
  free: Number(process.env.COACH_CHAT_LIMIT_FREE ?? 5),
  member: Number(process.env.COACH_CHAT_LIMIT_MEMBER ?? 50),
};

/** 1회 차감. 성공 시 오늘 사용 수, 한도 초과면 null. */
export async function takeMessage(userId: string, limit: number): Promise<number | null> {
  const { data, error } = await getServerSupabase().rpc('coach_chat_take', { p_user: userId, p_limit: limit });
  if (error) throw new Error(`coach_chat_take: ${error.message}`);
  return typeof data === 'number' ? data : null;
}

export async function refundMessage(userId: string): Promise<void> {
  const { error } = await getServerSupabase().rpc('coach_chat_refund', { p_user: userId });
  if (error) console.error('[coach-chat] refund failed', error.message);
}

export async function addTokens(userId: string, input: number, output: number): Promise<void> {
  const { error } = await getServerSupabase().rpc('coach_chat_add_tokens', { p_user: userId, p_in: input, p_out: output });
  if (error) console.error('[coach-chat] token log failed', error.message);
}
