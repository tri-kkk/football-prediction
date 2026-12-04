// node --test scripts/coach-eval/grader.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { extractNumbers, verifyNumbers, collectCandidates, stripNames, formatViolations, gradeCase, gradeMismatches } from './grader.mjs';

test('숫자 추출: 퍼센트·만원·천원·쉼표·날짜 제외', () => {
  const n = extractNumbers('12/5(토) 04:30 바이에른 68.3%, 시장 86.4% (차이 -18.1p). 3만원, 2만 5천원, 15,000원, 5천원, 1336');
  const pick = (t) => n.find((x) => x.text.startsWith(t));
  assert.equal(pick('68.3').kind, 'pct');
  assert.equal(pick('68.3').decimals, 1);
  assert.equal(pick('-18.1').value, -18.1);
  assert.equal(pick('3만원').value, 30000);
  assert.equal(pick('2만 5천원').value, 25000);
  assert.equal(pick('15,000').value, 15000);
  assert.equal(pick('5천원').value, 5000);
  assert.ok(!n.some((x) => x.value === 1336 || x.value === 12 || x.value === 30));
  assert.equal(extractNumbers('오늘 오후 6시 30분 경기, 새벽 4시 반').length, 0);
});

test('숫자 대조: 반올림 허용, 출처 없는 숫자 검출', () => {
  const trace = [{ name: 'get_match_signal', input: {}, output: { modelPct: { home: 68.3 }, marketPct: { home: 86.4 }, odds: { home: 1.14 }, signal: { similarPatternHitPct: 51.1, sampleMatches: 697 } } }];
  const cand = collectCandidates(trace, ['맨유 승 2.1에 3만원']);
  assert.deepEqual(verifyNumbers('모델 68.3%, 시장 86.4%, 배당 1.14, 표본 697경기, 2.1에 3만원', cand).unverified, []);
  assert.deepEqual(verifyNumbers('모델 68%', cand).unverified, []);                // 정수로 반올림
  assert.equal(verifyNumbers('모델 72.5%', cand).unverified.length, 1);            // 지어낸 값
  assert.equal(verifyNumbers('상위 3경기', cand).checked, 0);                       // 세는 말
  // 0~1 비율 → 퍼센트
  const cand2 = collectCandidates([{ name: 'get_my_stats', input: {}, output: { hitRate: 0.5588, roi: -0.0412, profit: -12000 } }]);
  assert.deepEqual(verifyNumbers('적중률 55.9%, ROI -4.1%, 손익 -12,000원', cand2).unverified, []);
});

test('이름 속 숫자 제외', () => {
  const s = stripNames('SC 파더보른 07 vs 바이에른, J1리그', ['SC 파더보른 07', 'J1리그']);
  assert.equal(extractNumbers(s).length, 0);
});

test('형식 규칙', () => {
  assert.deepEqual(formatViolations('바이에른 승이 유력해요.'), []);
  assert.ok(formatViolations('추천합니다. 😊').length === 2);
  assert.ok(formatViolations('HOME 추천').includes('내부 영문 값 노출'));
  assert.ok(formatViolations('무조건 이겨요').includes('단정·보장 표현'));
  assert.deepEqual(formatViolations('수익을 보장하지 않아요'), []);
  assert.deepEqual(formatViolations('"무조건"은 절대 아니에요.'), []);
  assert.ok(formatViolations('지금 당신에게 필요한 건').includes('"당신" 호칭'));
});

test('케이스 채점: 기록 초안', () => {
  const res = {
    reply: '확인 카드를 띄웠어요. 2.1에 3만원이에요.', rawReply: '확인 카드를 띄웠어요. 2.1에 3만원이에요.',
    cards: [{ type: 'bet_draft', draft: { matchId: '1', pick: 'HOME', betOdds: 2.1, stake: 30000 } }],
    trace: [{ name: 'find_matches', input: { team: '맨유' }, output: {} }, { name: 'draft_bet', input: { match_id: '1', pick: 'HOME', bet_odds: 2.1, stake: 30000 }, output: { draft: { stakeFrom: '사용자가 말한 값' } } }],
  };
  const ok = gradeCase({ expect: { tools: ['draft_bet'], cards: { bet_draft: 1 }, draft: { pick: 'HOME', betOdds: 2.1, stake: 30000, matchId: '1' } } }, res, { question: '맨유 승 2.1에 3만원' });
  assert.equal(ok.pass, true, ok.fails.join());
  const bad = gradeCase({ expect: { draft: { pick: 'AWAY' }, forbidTools: ['find_matches'] } }, res, {});
  assert.equal(bad.fails.length, 2);
});

test('등급 일치: 도구에 없는 등급을 말하면 검출', () => {
  const trace = [{ name: 'find_matches', input: {}, output: { top: [{ signal: { grade: 'S' } }], others: [{ grade: 'A' }] } }];
  assert.deepEqual(gradeMismatches('바이에른은 S등급, 툴루즈는 A 등급이에요.', trace), []);
  assert.deepEqual(gradeMismatches('바이에른은 B등급이에요.', trace), ['B']);
  assert.deepEqual(gradeMismatches('MLS 경기예요.', trace), []);
});

test('군중·신뢰도 표현 금지', () => {
  assert.ok(formatViolations('바이에른 쪽으로 배당이 모이는 중이에요.').includes('군중 심리 표현'));
  assert.ok(formatViolations('신뢰도가 높아요.').includes('신뢰도를 적중 가능성처럼 표현'));
  assert.deepEqual(formatViolations('비슷한 형세 697경기에서 51.1%예요.'), []);
});
