// app/api/coach/chat/route.ts
// POST /api/coach/chat — AI 코치 채팅 (TrendCoach 앱).
//
// 요청: { messages: [{ role: 'user'|'assistant', content }] }  마지막이 이번 질문
// 응답: { reply, cards: [{type:'bet_draft',draft} | {type:'match',match}], usage: { remaining, limit, plan } }
//
// 원칙: LLM 은 숫자를 만들지 않는다. 숫자는 전부 도구(lib/coachChat/tools.ts)가 DB·ksmModel 에서 가져온다.
// 기록 저장은 여기서 하지 않는다 — 앱 확인 카드 → POST /api/coach/bets.
//
// 평가 모드(답변 검증 세트, scripts/coach-eval): 헤더 x-coach-eval = COACH_EVAL_SECRET 이면
//   body.evalUserId·evalMember 로 실행하고, 한도를 차감하지 않으며, 도구 호출 기록(trace)을 함께 돌려준다.
import { NextRequest, NextResponse } from 'next/server';
import { getCoachUser } from '@/lib/coachAuth';
import { checkCoachMembership } from '@/lib/checkCoachMembership';
import { sanitizeMessages } from '@/lib/coachChat/messages';
import { runCoachChat } from '@/lib/coachChat/engine';
import { CHAT_LIMITS, takeMessage, refundMessage, addUsage } from '@/lib/coachChat/usage';
import { PUBLIC_TOOLS, replyCacheKey, getCachedReply, putCachedReply } from '@/lib/coachChat/replyCache';

export const maxDuration = 60;
export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isEval(req: NextRequest): boolean {
  const secret = process.env.COACH_EVAL_SECRET;
  return !!secret && secret.length >= 16 && req.headers.get('x-coach-eval') === secret;
}

export async function POST(req: NextRequest) {
  if (!process.env.ANTHROPIC_API_KEY) return NextResponse.json({ error: 'AI 코치 설정이 아직 안 됐어요' }, { status: 503 });

  let body: any;
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'JSON 파싱 실패' }, { status: 400 }); }
  const history = sanitizeMessages(body?.messages);
  if (!history) return NextResponse.json({ error: '보낼 메시지가 없어요' }, { status: 400 });

  // ── 평가 모드 ──
  if (isEval(req)) {
    if (typeof body.evalUserId !== 'string' || !UUID.test(body.evalUserId)) {
      return NextResponse.json({ error: 'evalUserId(uuid) 필요' }, { status: 400 });
    }
    const member = body.evalMember !== false;
    try {
      const r = await runCoachChat({ userId: body.evalUserId, member, history, remaining: 99 });
      return NextResponse.json({
        reply: r.reply, rawReply: r.rawReply, cards: r.cards, trace: r.trace,
        model: r.model, usage: r.usage, costUsd: r.costUsd, llmCalls: r.llmCalls,
        tokens: { input: r.usage.input + r.usage.cacheRead + r.usage.cacheWrite, output: r.usage.output },
      });
    } catch (e: any) {
      return NextResponse.json({ error: e?.message ?? 'eval failed' }, { status: 502 });
    }
  }

  // ── 일반 ──
  const user = await getCoachUser(req);
  if (!user) return NextResponse.json({ error: '로그인이 필요해요' }, { status: 401 });

  const member = await checkCoachMembership(user.userId);
  const plan = member ? 'member' : 'free';
  const limit = member ? CHAT_LIMITS.member : CHAT_LIMITS.free;

  let used: number | null;
  try {
    used = await takeMessage(user.userId, limit);
  } catch (e: any) {
    console.error('[coach-chat] usage', e?.message);
    return NextResponse.json({ error: '잠시 후 다시 시도해 주세요' }, { status: 500 });
  }
  if (used == null) {
    return NextResponse.json({
      error: member
        ? `오늘 메시지 ${limit}회를 모두 썼어요. 자정(한국 시간)에 다시 열려요.`
        : `무료 메시지 ${limit}회를 모두 썼어요. 멤버십이면 하루 ${CHAT_LIMITS.member}회까지 쓸 수 있어요.`,
      code: 'CHAT_LIMIT',
      usage: { remaining: 0, limit, plan },
    }, { status: 429 });
  }
  const remaining = Math.max(limit - used, 0);

  // 공용 질문(첫 질문) 답변 재사용 — 같은 요금제·같은 질문이면 10분간 LLM 없이 응답
  const firstTurn = history.length === 1;
  const cacheKey = firstTurn ? replyCacheKey(member, history[0].content) : null;
  if (cacheKey) {
    const hit = await getCachedReply(cacheKey);
    if (hit) {
      await addUsage(user.userId, { input: 0, cacheRead: 0, cacheWrite: 0, output: 0 }, 0, true);
      return NextResponse.json({ reply: hit.reply, cards: hit.cards, usage: { remaining, limit, plan } });
    }
  }

  try {
    const r = await runCoachChat({ userId: user.userId, member, history, remaining });
    await addUsage(user.userId, r.usage, r.costUsd);
    const publicOnly = r.trace.length > 0 && r.trace.every((t) => PUBLIC_TOOLS.has(t.name) && !t.isError);
    if (cacheKey && publicOnly) await putCachedReply(cacheKey, r.reply, r.cards);
    return NextResponse.json({ reply: r.reply, cards: r.cards, usage: { remaining, limit, plan } });
  } catch (e: any) {
    console.error('[coach-chat] llm', e?.status, e?.message);
    await refundMessage(user.userId);
    return NextResponse.json({ error: 'AI 코치가 잠시 답하지 못했어요. 다시 시도해 주세요.' }, { status: 502 });
  }
}
