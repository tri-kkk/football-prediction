// app/api/coach/chat/route.ts
// POST /api/coach/chat — AI 코치 채팅 (TrendCoach 앱).
//
// 요청: { messages: [{ role: 'user'|'assistant', content }] }  마지막이 이번 질문
// 응답: { reply, cards: [{type:'bet_draft',draft} | {type:'match',match}], usage: { remaining, limit, plan } }
//
// 원칙: LLM 은 숫자를 만들지 않는다. 숫자는 전부 도구(lib/coachChat/tools.ts)가 DB·ksmModel 에서 가져온다.
// 기록 저장은 여기서 하지 않는다 — 앱 확인 카드 → POST /api/coach/bets.
import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { getCoachUser } from '@/lib/coachAuth';
import { checkCoachMembership } from '@/lib/checkCoachMembership';
import { createToolRunner, TOOL_DEFS, kstLabel } from '@/lib/coachChat/tools';
import { STATIC_SYSTEM, contextSystem } from '@/lib/coachChat/prompt';
import { sanitizeMessages, pickModel } from '@/lib/coachChat/messages';
import { CHAT_LIMITS, takeMessage, refundMessage, addTokens } from '@/lib/coachChat/usage';

export const maxDuration = 60;
export const dynamic = 'force-dynamic';

const MODELS = {
  fast: process.env.COACH_MODEL_FAST || 'claude-haiku-4-5-20251001',   // 기록 파싱
  smart: process.env.COACH_MODEL_SMART || 'claude-sonnet-4-6',          // 추천라인 설명·성적 코칭
};
const MAX_ROUNDS = 5;      // 도구 호출 왕복 상한
const MAX_TOKENS = 900;

let _client: Anthropic | null = null;
const client = () => (_client ??= new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY }));

/** 앱은 텍스트를 그대로 보여 주므로 마크다운 강조·헤더 기호를 걷어 낸다(프롬프트 규칙의 안전망). */
function plainText(s: string): string {
  return s
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/__(.+?)__/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .trim();
}

export async function POST(req: NextRequest) {
  const user = await getCoachUser(req);
  if (!user) return NextResponse.json({ error: '로그인이 필요해요' }, { status: 401 });
  if (!process.env.ANTHROPIC_API_KEY) return NextResponse.json({ error: 'AI 코치 설정이 아직 안 됐어요' }, { status: 503 });

  let body: any;
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'JSON 파싱 실패' }, { status: 400 }); }
  const history = sanitizeMessages(body?.messages);
  if (!history) return NextResponse.json({ error: '보낼 메시지가 없어요' }, { status: 400 });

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

  const tools = createToolRunner({ userId: user.userId, member });
  const model = pickModel(history[history.length - 1].content, MODELS);
  const system: Anthropic.TextBlockParam[] = [
    { type: 'text', text: STATIC_SYSTEM, cache_control: { type: 'ephemeral' } },
    { type: 'text', text: contextSystem({ nowKST: kstLabel(new Date().toISOString()), member, remaining }) },
  ];
  const convo: Anthropic.MessageParam[] = history.map((m) => ({ role: m.role, content: m.content }));

  let inTok = 0;
  let outTok = 0;
  let reply = '';
  try {
    for (let round = 0; round < MAX_ROUNDS; round++) {
      const res = await client().messages.create({
        model,
        max_tokens: MAX_TOKENS,
        system,
        tools: TOOL_DEFS,
        messages: convo,
      });
      inTok += (res.usage.input_tokens ?? 0) + (res.usage.cache_creation_input_tokens ?? 0) + (res.usage.cache_read_input_tokens ?? 0);
      outTok += res.usage.output_tokens ?? 0;

      const text = res.content.filter((b): b is Anthropic.TextBlock => b.type === 'text').map((b) => b.text).join('\n').trim();
      if (res.stop_reason !== 'tool_use') {
        reply = text;
        break;
      }
      const calls = res.content.filter((b): b is Anthropic.ToolUseBlock => b.type === 'tool_use');
      const results = await Promise.all(calls.map(async (c) => {
        const r = await tools.run(c.name, c.input);
        return { type: 'tool_result' as const, tool_use_id: c.id, content: r.content, is_error: r.isError || undefined };
      }));
      convo.push({ role: 'assistant', content: res.content });
      convo.push({ role: 'user', content: results });
      if (round === MAX_ROUNDS - 1) reply = text; // 상한 도달: 마지막 텍스트라도 돌려줌
    }
  } catch (e: any) {
    console.error('[coach-chat] llm', e?.status, e?.message);
    await refundMessage(user.userId);
    return NextResponse.json({ error: 'AI 코치가 잠시 답하지 못했어요. 다시 시도해 주세요.' }, { status: 502 });
  }

  await addTokens(user.userId, inTok, outTok);

  reply = plainText(reply);
  tools.fillMatchCards();
  if (!reply) {
    reply = tools.cards.length
      ? '아래 카드를 확인해 주세요.'
      : '질문을 이해하지 못했어요. "오늘 볼 만한 경기?"나 "맨유 승 2.1에 3만원"처럼 말해 주세요.';
  }

  return NextResponse.json({
    reply,
    cards: tools.cards,
    usage: { remaining, limit, plan },
  });
}
