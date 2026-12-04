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

/** 토큰(캐시 읽기·쓰기 구분)·비용·답변 재사용 여부 누적 — sql/trendcoach_008 */
export async function addUsage(
  userId: string,
  u: { input: number; cacheRead: number; cacheWrite: number; output: number },
  costUsd: number,
  cacheHit = false,
): Promise<void> {
  const { error } = await getServerSupabase().rpc('coach_chat_add_usage', {
    p_user: userId, p_in: u.input, p_cache_read: u.cacheRead, p_cache_write: u.cacheWrite,
    p_out: u.output, p_cost: Math.round(costUsd * 1e6) / 1e6, p_cache_hit: cacheHit,
  });
  if (error) console.error('[coach-chat] usage log failed', error.message);
}
