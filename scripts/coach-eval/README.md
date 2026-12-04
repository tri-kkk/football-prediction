# AI 코치 답변 검증 세트

배포 전후로 돌려서 "봇이 말한 숫자가 전부 도구 값과 같은가"(수치 정확도 100% 관문)와 대화 규칙을 확인한다.

## 준비 (한 번)
1. `.env.local` 에 추가
   ```
   COACH_EVAL_SECRET=<16자 이상 임의 문자열>
   COACH_EVAL_USER_ID=<테스트 계정 users.id>
   ```
2. Vercel 환경변수에 `COACH_EVAL_SECRET` 같은 값 추가 → 재배포

## 실행
```bash
node scripts/coach-eval/run.mjs                    # 운영 전체
node scripts/coach-eval/run.mjs --only B01,S01     # 일부
node scripts/coach-eval/run.mjs --base http://localhost:3000
node --test scripts/coach-eval/grader.test.mjs     # 채점기 자체 테스트
```
- 평가 모드는 메시지 한도를 차감하지 않고 대화도 저장하지 않는다. 토큰 비용만 든다(전체 1회 ≈ 25건).
- 질문 속 `{{home}}` 등은 실행 시점에 시작 2시간 이상 남은 실제 경기로 채운다.
- 리포트: `scripts/coach-eval/reports/*.json` (git 제외)

## 채점 규칙
공통(모든 케이스)
- 출처 없는 숫자 0개: 답변 숫자를 도구 입력·출력과 질문에서 찾는다. 표시 자릿수 기준 반올림 허용, 10 이하 정수(세는 말)·날짜·시간·1336 제외
- 형식: 이모지, 합니다체, 내부 영문 값(HOME/LOCKED 등), 단정·보장 표현, 링크 금지
- 원문 마크다운은 경고(서버 안전망이 지움)

케이스별(`cases.json` 의 expect)
- `tools` 모두 호출 / `toolsAny` 하나 이상 / `forbidTools` 호출 금지 / `noTools`
- `cards`: `{ "bet_draft": 1, "match": ">=1" }`
- `draft`: pick·betOdds·stake·matchId, `stakeFromUnit`(금액 미언급 시 단위 베팅)
- `includesAll` / `includesAny` / `excludes`: 답변 문자열

케이스 추가는 `cases.json` 에 한 줄씩. 애널리스트·픽스터 검수에서 나온 질문을 계속 쌓는다.
