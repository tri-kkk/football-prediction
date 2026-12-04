// lib/coachChat/engine.ts
// AI 코치 한 턴 실행 (Claude 도구 호출 루프). /api/coach/chat 과 답변 검증(평가 모드)이 같이 쓴다.
import Anthropic from '@anthropic-ai/sdk';
import { createToolRunner, TOOL_DEFS, kstLabel } from './tools';
import { STATIC_SYSTEM, contextSystem } from './prompt';
import { pickModel, type InMessage } from './messages';
import { costUsd, emptyUsage, type Usage } from './cost';

const MODELS = {
  fast: process.env.COACH_MODEL_FAST || 'claude-haiku-4-5-20251001',   // 기록 파싱
  smart: process.env.COACH_MODEL_SMART || 'claude-sonnet-4-6',          // 추천라인 설명·성적 코칭
};
const MAX_ROUNDS = 5;      // 도구 호출 왕복 상한
const MAX_TOKENS = 900;

let _client: Anthropic | null = null;
const client = () => (_client ??= new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY }));

/** 앱은 텍스트를 그대로 보여 주므로 마크다운 강조·헤더 기호를 걷어 낸다(프롬프트 규칙의 안전망). */
export function plainText(s: string): string {
  return s
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/__(.+?)__/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .trim();
}

export interface TraceEntry { name: string; input: unknown; output: unknown; isError: boolean }

export interface ChatTurnResult {
  reply: string;
  rawReply: string;            // 안전망 처리 전(검증용)
  cards: ReturnType<typeof createToolRunner>['cards'];
  model: string;
  usage: Usage;
  costUsd: number;
  llmCalls: number;
  trace: TraceEntry[];
}

export async function runCoachChat(opts: {
  userId: string;
  member: boolean;
  history: InMessage[];
  remaining: number;
}): Promise<ChatTurnResult> {
  const tools = createToolRunner({ userId: opts.userId, member: opts.member });
  const model = pickModel(opts.history[opts.history.length - 1].content, MODELS);
  const system: Anthropic.TextBlockParam[] = [
    { type: 'text', text: STATIC_SYSTEM, cache_control: { type: 'ephemeral' } },
    { type: 'text', text: contextSystem({ nowKST: kstLabel(new Date().toISOString()), member: opts.member, remaining: opts.remaining }) },
  ];
  const convo: Anthropic.MessageParam[] = opts.history.map((m) => ({ role: m.role, content: m.content }));
  const trace: TraceEntry[] = [];

  const usage = emptyUsage();
  let llmCalls = 0;
  let raw = '';
  for (let round = 0; round < MAX_ROUNDS; round++) {
    const res = await client().messages.create({
      model,
      max_tokens: MAX_TOKENS,
      system,
      tools: TOOL_DEFS,
      messages: convo,
    });
    llmCalls++;
    usage.input += res.usage.input_tokens ?? 0;
    usage.cacheWrite += res.usage.cache_creation_input_tokens ?? 0;
    usage.cacheRead += res.usage.cache_read_input_tokens ?? 0;
    usage.output += res.usage.output_tokens ?? 0;

    const text = res.content.filter((b): b is Anthropic.TextBlock => b.type === 'text').map((b) => b.text).join('\n').trim();
    if (res.stop_reason !== 'tool_use') {
      raw = text;
      break;
    }
    const calls = res.content.filter((b): b is Anthropic.ToolUseBlock => b.type === 'tool_use');
    const results = await Promise.all(calls.map(async (c) => {
      const r = await tools.run(c.name, c.input);
      trace.push({ name: c.name, input: c.input, output: safeParse(r.content), isError: r.isError });
      return { type: 'tool_result' as const, tool_use_id: c.id, content: r.content, is_error: r.isError || undefined };
    }));
    convo.push({ role: 'assistant', content: res.content });
    convo.push({ role: 'user', content: results });
    if (round === MAX_ROUNDS - 1) raw = text; // 상한 도달: 마지막 텍스트라도 돌려줌
  }

  let reply = plainText(raw);
  tools.fillMatchCards();
  if (!reply) {
    reply = tools.cards.length
      ? '아래 카드를 확인해 주세요.'
      : '질문을 이해하지 못했어요. "오늘 볼 만한 경기?"나 "맨유 승 2.1에 3만원"처럼 말해 주세요.';
  }
  return { reply, rawReply: raw, cards: tools.cards, model, usage, costUsd: costUsd(model, usage), llmCalls, trace };
}

function safeParse(s: string): unknown {
  try { return JSON.parse(s); } catch { return s; }
}
