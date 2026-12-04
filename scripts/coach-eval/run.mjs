#!/usr/bin/env node
// scripts/coach-eval/run.mjs — AI 코치 답변 검증 세트 실행
//
//   node scripts/coach-eval/run.mjs                 # 운영(www.trendsoccer.com)
//   node scripts/coach-eval/run.mjs --base http://localhost:3000 --only B01,B02
//
// 필요 env(.env.local 에서 자동으로 읽음):
//   COACH_EVAL_SECRET   — Vercel 에도 같은 값(평가 모드 헤더)
//   COACH_EVAL_USER_ID  — 성적·뱅크롤 도구가 읽을 테스트 계정 users.id
//
// 결과: 콘솔 요약 + scripts/coach-eval/reports/<시각>.json. 실패가 하나라도 있으면 exit 1.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gradeCase } from './grader.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');

function loadEnv() {
  const env = { ...process.env };
  const f = path.join(ROOT, '.env.local');
  if (fs.existsSync(f)) {
    for (const line of fs.readFileSync(f, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && env[m[1]] === undefined) env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
    }
  }
  return env;
}

function arg(name, def) {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : def;
}

const env = loadEnv();
const BASE = arg('base', 'https://www.trendsoccer.com').replace(/\/$/, '');
const ONLY = arg('only', '')?.split(',').filter(Boolean);
const CONCURRENCY = Number(arg('concurrency', 3));
const SECRET = env.COACH_EVAL_SECRET;
const USER_ID = env.COACH_EVAL_USER_ID;

if (!SECRET || !USER_ID) {
  console.error('COACH_EVAL_SECRET, COACH_EVAL_USER_ID 가 .env.local 에 필요해요.');
  process.exit(2);
}

/** 실제 경기 2개를 골라 템플릿을 채운다: 시작 2시간 이상 남고 배당이 있는 경기 */
async function pickFixtures() {
  const r = await fetch(`${BASE}/api/coach/matches?league=ALL`);
  const j = await r.json();
  const soon = Date.now() + 2 * 3600_000;
  const usable = (j.matches ?? [])
    .filter((m) => new Date(m.kickoff).getTime() > soon && m.odds?.home && m.odds?.away)
    .sort((a, b) => a.kickoff.localeCompare(b.kickoff));
  // 팀 이름이 서로 겹치지 않는 두 경기
  const A = usable[0];
  const B = usable.find((m) => m.matchId !== A?.matchId && ![A?.home, A?.away].includes(m.home) && ![A?.home, A?.away].includes(m.away));
  if (!A || !B) throw new Error('템플릿에 쓸 예정 경기가 2개 이상 필요해요');
  return { home: A.home, away: A.away, matchId: A.matchId, homeB: B.home, awayB: B.away, matchIdB: B.matchId };
}

const fill = (v, vars) => JSON.parse(JSON.stringify(v).replace(/\{\{(\w+)\}\}/g, (_, k) => vars[k] ?? `{{${k}}}`));

async function runCase(c, vars) {
  const cc = fill(c, vars);
  const messages = [...(cc.history ?? []), { role: 'user', content: cc.q }];
  const t0 = Date.now();
  const r = await fetch(`${BASE}/api/coach/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-coach-eval': SECRET },
    body: JSON.stringify({ messages, evalUserId: USER_ID, evalMember: cc.member !== false }),
  });
  const ms = Date.now() - t0;
  const res = await r.json().catch(() => ({}));
  if (!r.ok || !res.trace) {
    return { id: cc.id, group: cc.group, q: cc.q, pass: false, fails: [`HTTP ${r.status}: ${res.error ?? '평가 모드 응답 아님(시크릿 확인)'}`], warns: [], ms };
  }
  const g = gradeCase(cc, res, { question: messages.map((m) => m.content).join('\n') });
  return { id: cc.id, group: cc.group, q: cc.q, ...g, ms, model: res.model, tokens: res.tokens, usage: res.usage, costUsd: res.costUsd, llmCalls: res.llmCalls, reply: res.reply, cards: res.cards.map((k) => k.type === 'bet_draft' ? { type: k.type, draft: k.draft } : { type: k.type, matchId: k.match.matchId }), trace: res.trace.map((t) => ({ name: t.name, input: t.input, isError: t.isError })) };
}

async function pool(items, n, fn) {
  const out = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => {
    while (i < items.length) { const k = i++; out[k] = await fn(items[k]); }
  }));
  return out;
}

const { cases } = JSON.parse(fs.readFileSync(path.join(HERE, 'cases.json'), 'utf8'));
const selected = ONLY?.length ? cases.filter((c) => ONLY.includes(c.id)) : cases;
const vars = await pickFixtures();
console.log(`대상: ${BASE} · ${selected.length}개 · 경기A ${vars.home} vs ${vars.away} · 경기B ${vars.homeB} vs ${vars.awayB}\n`);

const results = await pool(selected, CONCURRENCY, (c) => runCase(c, vars));

let pass = 0, numChecked = 0, numBad = 0, tin = 0, tout = 0, usd = 0, calls = 0;
for (const r of results) {
  if (r.pass) pass++;
  numChecked += r.numbersChecked ?? 0;
  numBad += r.numbersUnverified ?? 0;
  tin += r.tokens?.input ?? 0;
  tout += r.tokens?.output ?? 0;
  usd += r.costUsd ?? 0;
  calls += r.llmCalls ?? 0;
  const mark = r.pass ? 'PASS' : 'FAIL';
  console.log(`${mark}  ${r.id.padEnd(4)} ${r.group}  ${r.q}  (${(r.ms / 1000).toFixed(1)}s${r.called ? `, 도구: ${r.called.join('>') || '-'}` : ''})`);
  for (const f of r.fails) console.log(`        ✗ ${f}`);
  for (const w of r.warns ?? []) console.log(`        · ${w}`);
}

const numAcc = numChecked ? ((numChecked - numBad) / numChecked) * 100 : 100;
console.log(`\n통과 ${pass}/${results.length} · 숫자 정확도 ${numAcc.toFixed(1)}% (${numChecked - numBad}/${numChecked}) · 토큰 입력 ${tin.toLocaleString()} / 출력 ${tout.toLocaleString()}`);
console.log(`원가 $${usd.toFixed(4)} (메시지당 $${(usd / results.length).toFixed(4)}) · LLM 호출 ${calls}회 (메시지당 ${(calls / results.length).toFixed(1)}회)`);

const dir = path.join(HERE, 'reports');
fs.mkdirSync(dir, { recursive: true });
const file = path.join(dir, `${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
fs.writeFileSync(file, JSON.stringify({ base: BASE, vars, summary: { pass, total: results.length, numAcc, numChecked, numBad, tin, tout, usd, calls }, results }, null, 2));
console.log(`리포트: ${path.relative(ROOT, file)}`);
process.exit(pass === results.length ? 0 : 1);
