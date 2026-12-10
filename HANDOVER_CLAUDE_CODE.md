# TrendCoach / TrendSoccer — Claude Code 인계 문서

작성: 2026-12-10 · Cowork 세션에서 Claude Code로 이전
대상 레포: `C:\Users\SPOFEED\Desktop\football-prediction` (GitHub `tri-kkk/football-prediction`, 브랜치 `main`)

---

## 0. 먼저 읽을 것 — 작업 규칙

- **답변은 항상 한국어.** 영어로 답하면 지적받음.
- 오스카님은 **명령(테스트·커밋·푸시)만 실행**한다. 파일 수정은 Claude가 직접 하고, 끝나면 실행할 명령을 정리해 준다.
- 커밋은 **`git add <파일 지정>`만** 쓴다. `git add .` 금지.
  - 절대 넣지 말 것: `next-env.d.ts`, `Claude outputs/`, 루트의 `*.zip`·`shorts_sample_*.mp4`·`_to_delete/`.
- 커밋 메시지 끝에 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
  - PowerShell이므로 `-m` 두 번에, 두 번째 안의 줄바꿈은 `` `n `` 로 쓴다.
- 문구에 **"확실", "보장"** 같은 단어 금지. 적중률은 항상 "앞으로의 결과를 보장하지 않아요" 고지와 함께 쓴다.
- 비회원·회원 구분이 걸린 변경은 **서버(Next.js)와 앱(Flutter)을 같이** 바꾼다. 한쪽만 커밋하면 빌드가 깨진다.
  - 12-07에 `matches_screen.dart`만 먼저 올라가 그런 일이 있었음.
- 결과 보고는 짧게: 무엇을 바꿨는지, 남은 결정, 커밋 명령.
- 큰 화면 작업은 **화면 녹화나 캡처로 확인**한 뒤 넘긴다. 오스카님은 "연출·모션이 고급져야 한다"를 계속 강조한다.

## 1. 서비스 한 줄 요약

- **TrendSoccer** (trendsoccer.com): 한국향 축구·야구 예측·분석 웹. Next.js 15 + Supabase + Vercel.
- **TrendCoach**: TrendSoccer 위에 올린 별도 브랜드, 글로벌 대상(한국어·영어).
  - 웹 코치: `coach.trendsoccer.com`, 코드는 `app/coach`.
  - Flutter 앱: `mobile/trendcoach`.
  - 컨셉: **"배당과 무관하게, 확률이 높은 경기만 골라 공개한다"**. 픽만 주는 정보 구독형이고, 지갑·금액·배당 노출은 없다.

## 2. TrendCoach 확정 결정 (2026-12)

| 항목 | 결정 |
|---|---|
| 회원제 | 철저한 회원제. 비회원에게 다가오는 픽 0경기, 성적표만 공개 |
| 픽 공개 | 경기별 **킥오프 72시간 전**, 공개 순간 값으로 **고정**하고 그 값으로 채점 (글로벌이라 고정 시각 일괄 공개 아님) |
| 공개 단계 | 매우 유력(모델 확률 ≥72%) / 유력(≥65%). 참고 리그는 매우 유력만 |
| 리그 | 유럽·아시아 주요 **1부**만. 2부 제외. 수집 가능한 1부는 최대한 추가 |
| 배당·KSM | 화면에서 배당 완전 숨김. "KSM" 이름 노출 금지 |
| 가격 | 목표 **월 ₩55,000**(추후 확정) — 이 가치를 원하는 사람만 오라는 프리미엄 포지셔닝 |
| 인트로 | 첫 실행 4장(결론 79.2% → 선택 → 꾸준함 → 멤버십). 비회원 재노출은 24시간 1회 + 잠긴 곳 탭 시 |
| 연령 확인 | 앱 안에 만 19세 확인 화면 없음. 스토어 콘텐츠 등급으로 처리 |
| 메시지 | "정확한 확률 높은 경기만 제공"이 핵심. 과정 설명 문구(예: "결과를 보고 고르지 않아요…")는 넣지 않는다 |
| 기록 서사 | "원래부터 계속 기록해 온 솔루션". "지금부터 쌓습니다" 류 문구 금지 |
| 디자인 | 전문 애널리틱스 앱. 데이터 나열보다 **성과**를 보여 주고, 연출·움직임이 고급스러워야 함 |
| 메인 앱 | 외주가 만든 TrendSoccer 메인 Flutter 앱과 **별개**. TrendCoach는 새로 작성 |

## 3. 코드 지도

### 서버 (Next.js, 레포 루트)

- `lib/coachTier.ts` — 단계 기준값(72%/65%), `REVEAL_HOURS = 72`, `TIER_BASE`(매우 유력 418/331).
- `lib/coachMatchService.ts` — 경기 + 모델 신호 조립, `attachPicks`.
- `lib/coachReveal.ts`
  - `loadRevealed`(60초 캐시), `withReveal`
  - `getPublishedMatches` / `getPublishedMatch`
  - `nextRevealAt`
- `lib/coachGate.ts` — 회원 게이트(`gateMatches`)와 `publicView`(배당·마켓 제거).
- `lib/coachLeagueGroups.ts` — 리그를 주요/참고로 자동 분류. 실제 기록은 `revealed_*`만 사용.
- `lib/coachBacktestStats.ts` — 검증(백테스트) 집계 상수. 숫자는 4장 참고.
- `lib/coachChat/*` — AI 코치 챗봇. Sonnet 도구 루프, 비회원은 픽 거절. 상세는 `claude/AI_COACH_CHAT_BACKEND_20261204.md`.
- API
  - `app/api/coach/matches` — 비회원: `{member:false, locked:true, matches:[]}`
  - `app/api/coach/match/[matchId]`, `app/api/coach/slips`, `app/api/coach/track-record`
  - `app/api/coach/chat`, `app/api/coach/profile`
  - `app/api/cron/coach-picks` — snapshot·settle
- 웹 코치 화면: `app/coach/*`. 주요 파일은 `ui.tsx`(`PicksLocked`), `matches`, `record`, `page.tsx`.
- 모바일 결제·인증: `app/api/v1/mobile/*`, `lib/apple-iap.ts`, `lib/google-play.ts`. 상세는 `claude/APPLE_IAP_PURCHASE_B44_20261204.md`.

### Flutter 앱 (`mobile/trendcoach`)

- 상태관리: Riverpod 3, 라우터: go_router 18, 통신: dio.
- `lib/app/router.dart`
  - 탭: 코치 / 경기 / 내 픽 / 성적표
  - `/intro?mode=full|paywall`: 전체 화면, 페이드 전환
- `lib/app/home_shell.dart` — 인트로 노출 판단.
  - 첫 실행이면 기기 값만으로 바로 띄운다.
  - 재방문 비회원은 24시간 지났을 때만 띄운다. 회원 여부를 3초 안에 모르면 그번엔 안 띄운다.
- `lib/features/intro/`
  - `domain/intro_data.dart` — 검증 숫자와 418경기 적중 순서. 서버 `coachBacktestStats`와 같은 값을 앱에 내장(오프라인 첫 실행 대비).
  - `application/intro_gate.dart` — SharedPreferences `intro_seen_v1`, `intro_paywall_at`.
  - `presentation/intro_screen.dart` — 4장 PageView.
  - `presentation/widgets/motion.dart` — `IntroColors`, `IntroMotion`(곡선), `Timeline.seg`(구간 길이가 장 길이를 넘으면 assert), `Reveal`, `HeroNumber`, `PressScale`, 버튼 스타일.
  - `presentation/widgets/charts.dart` — `drawScanLine`(판독선), `GridBackgroundPainter`, `PickDotGridPainter`, `SelectionGridPainter`, `LollipopPainter`.
- `lib/features/record/`
  - `presentation/record_screen.dart` — 광고형 성적표. `OnView`(스크롤로 화면에 들어오면 1회 재생), 비회원 하단 가입 바, `recordMemberProvider`.
  - `presentation/widgets/record_charts.dart` — `GapBars`, `RingPainter`, `CalibRow`·`CalibAxis`, `LollipopLabels`.
- `lib/features/matches/` — 경기 탭. 비회원이면 `PicksLocked`에서 "멤버십 보기" → `/intro?mode=paywall`.
- 숫자 글꼴: `assets/fonts/Inter-Medium·SemiBold.otf`. OFL 라이선스, 숫자·라틴·₩만 남긴 서브셋, tnum 포함.
- 테스트: `test/*.dart`. 12-07 기준 **38개 전부 통과**. `flutter analyze` 경고 0.

## 4. 데이터·숫자 (검증 기록 = 백테스트, 2025.01–2026.12)

| 항목 | 값 |
|---|---|
| 모든 1부 경기를 다 찍을 때 | 12,303경기 / 48.6% |
| 공개 픽 전체(매우 유력+유력) | 1,133경기 / 815적중 / **71.9%** |
| 매우 유력 | 418경기 / 331적중 / **79.2%** |
| 유력 | 715경기 / 484적중 / 67.7% |
| 최장 연속 적중 | 매우 유력 23, 전체 15 |
| 월 적중률 65% 이상 | 18개월 중 16개월 (월 10경기 이상인 달만) |
| 주 적중률 70% 이상 | 58주 중 35주 (주 5경기 이상인 주만) |
| 연도별 | 2025년 72.1%(420경기) / 2026년 71.8%(713경기) |
| 확률 구간별 | 65~72% → 67.7% · 72~80% → 79.1% · 80%+ → 80.0% |

- 검증 기록과 실제 공개 기록은 **절대 섞지 않는다**.
- 메인 사이트의 `pick_recommendations`(2,119건 정산)는 다른 모델이라 섞지 않는다.
- 실제 공개 현황(12-10 조회): 공개 9경기, 채점 0경기, 첫 공개 12-08 12:05 UTC. 첫 채점은 12/11 경기부터.
- 앱 성적표의 "실제 공개 기록" 구역은 **20경기 이상 쌓이면** 요약 타일을 보여 준다. 채점된 픽이 있으면 목록은 바로 보여 준다. 둘 다 없으면 구역을 숨긴다.

## 5. DB·크론 (Supabase 프로젝트 `riqvjiiwjyynvhuynisv`)

- `coach_picks` — 경기별 모델 픽.
  - `revealed_at / revealed_pick / revealed_prob / revealed_tier / revealed_model / revealed_hit` 는 공개 순간의 고정 값.
  - 스키마 파일: `sql/trendcoach_012_pick_reveal.sql` (운영 적용됨).
- 챗봇 테이블: `coach_profiles`, `coach_chat_usage`, `coach_chat_reply_cache`, RPC `coach_chat_*` (`sql/trendcoach_007·008`).
- 크론 (pg_cron):

| jobid | 이름 | 주기 | 하는 일 |
|---|---|---|---|
| 146 | `coach-picks-snapshot` | `5,35 * * * *` | 모델 값 갱신, 72시간 안 공개 단계 경기를 1회 고정 |
| 147 | `coach-picks-settle` | `20 * * * *` | `hit`·`revealed_hit` 채점 |
| 117 | `settle-coach-bets` | `*/15 * * * *` | 예전 베팅 기록 정산 |

- 117번은 지갑 제거 이후 필요 없을 수 있으니 확인할 것. 실제로는 `/api/cron/settle-bets`를 부르므로, 정리 전에 이 경로를 쓰는 다른 곳이 있는지 같이 본다.
- 크론 기록은 `cron.job_run_details`를 `jobid`로 거른다(`jobname` 아님).
- 날짜는 DB에 UTC로 저장하고 화면에서 변환한다.

## 6. 디자인·모션 언어 (인트로 = 성적표 공통)

- 색
  - 바탕 `#070B14`, 강조 `#4C9DFF`
  - 글자 `#EAF0FA` / 보조 `#B4C0D4` / 흐림 `#9AA6BD`
  - 선 `0x1FFFFFFF`, 면 `0x12FFFFFF`
- 시그니처: **판독선**(1px + 16px 잔상)이 기록을 "읽어 내고", 값 글자는 그 뒤에 나타난다.
- 카운트업은 화면당 하나(79.2)만. 나머지 숫자는 8px 페이드업. 글자는 600ms 안에 자리를 잡는다.
- 곡선: emph `Cubic(0.05,0.7,0.1,1)`, std `Cubic(0.2,0,0,1)`. 페이지 넘김 340ms.
- 버튼: Material 물결 없이 누르면 0.98배. 햅틱은 iOS/Android에서만, 페이지가 멈춘 뒤 1회.
- 접근성
  - "모션 줄이기"면 첫 프레임부터 최종 상태.
  - 글씨 배율은 최대 1.3배.
  - 작은 화면(360×640)과 큰 글씨에서 넘침 0.
- Figma
  - 파일 `D59EaRWMCfqYBPYEk5mFyo` ("TrendCoach 앱 디자인")
  - 인트로 섹션 `58:2544`, 노트 `64:3133`
  - 메인 사이트 테마는 별도 파일 `b7nJDvmcQAZmwn6UM7xfti`
- 장기 방향: 다크 = "Signal Glass", 라이트 = "Analyst Slate"(라이트 테마는 아직 없음).

## 7. 확인·검증 방법

- Flutter (`mobile/trendcoach`): `flutter analyze` → `flutter test`.
- 서버 (레포 루트): `npm run lint` → `npm run build`. 로컬 실행은 `npm run dev`, 값은 `.env.local`.
- 인트로·성적표를 웹으로 녹화하던 방법 (Cowork에서 쓰던 방식, 레포에는 없음)
  - `lib/main_preview.dart` / `main_record.dart`를 임시로 만들어 provider를 실서버 JSON으로 override한다.
  - `?slow=4`로 `timeDilation`을 걸어 느리게 찍는다.
  - 빌드: `flutter build web --release -t <파일> --no-web-resources-cdn`
  - Playwright CDP screencast로 녹화하고, ffmpeg로 4배속 처리한다.
  - 웹에서는 마우스 드래그도 페이지가 넘어간다(`dragDevices` 설정).
- 서버: 운영 `GET https://coach.trendsoccer.com/api/coach/track-record` 로 숫자를 확인한다.
- 챗봇 검증 세트: `node scripts/coach-eval/run.mjs`
  - 필요한 값: `.env.local`의 `COACH_EVAL_SECRET`, `COACH_EVAL_USER_ID`.
  - 마지막 결과: 26/26, 숫자 정확도 100%.
  - **회원제 이후 케이스 갱신이 필요하다**(비회원 픽 거절, 공개 전 경기).

## 8. 남은 일 (우선순위 순)

1. **웹 `/coach/record`를 앱 성적표와 같은 광고형 구성으로** 바꾸기. 앱 확정 후 하기로 함.
2. **coach-eval 케이스 갱신**: 비회원 픽 거절, 공개 전 "아직 공개 전" 응답.
3. **인앱 결제 연결**
   - 인트로 결제 버튼 `onSubscribe`가 지금은 "결제는 곧 열려요" 안내만 띄운다.
   - 가격 ₩55,000 확정 후 스토어 상품을 만든다.
   - 기존 TrendSoccer 상품(monthly ₩4,900 / quarterly ₩9,900)과 별개.
4. **앱 로그인**(Google·Naver·Apple). 지금은 설정 화면의 개발용 토큰이고, 인트로 "로그인" 버튼은 임시로 설정 화면을 연다.
5. 실제 공개 기록이 20경기를 넘으면 성적표의 "실제 공개 기록" 연출을 다시 점검한다.
6. 영어 문구, 라이트 테마.
7. FCM·APNs 푸시(공개 알림), 실기기 테스트.
8. 크론 117 `settle-coach-bets` 정리 여부 확인.

## 9. 주의할 함정

- 모바일 DB insert는 **varchar 길이 제약**을 먼저 확인한다(`payment_method` 10자 → iOS는 `'APPLE_IAP'`). 길이 초과는 400이 아니라 500이 난다.
- Apple IAP Production API는 앱 첫 출시 전엔 401이다. 코드는 Sandbox로 폴백하니 정상이다.
- Flutter 테스트 폰트(Ahem)는 글자가 정사각형이라 넘침이 실제보다 크게 잡힌다. 넘침이 잡히면 FittedBox나 Expanded로 처리한다.
- 스크롤 리스너 안에서는 아직 배치 전이라 위젯 위치가 예전 값이다. 위치는 다음 프레임에 잰다(`OnView._onScroll` 참고).
- `Future.delayed`를 쓰면 테스트가 "Timer pending"으로 실패한다. 취소 가능한 `Timer`를 쓰고 dispose에서 cancel한다.
- `Timeline.seg(start, len)`의 `start+len`이 장 길이를 넘으면 끝까지 그려지지 않는다. assert가 잡아 준다.
- `dart format`을 레포 전체에 돌리지 말 것. 수정한 파일만 돌린다(관계없는 diff 방지).

## 10. 참고 문서 (claude.ai 프로젝트 "승부예측 프로그램 제작"의 `claude/` 폴더)

> 이 문서들은 **레포에 없다**. Claude Code는 열 수 없으니, 필요하면 오스카님께 해당 문서를 레포에 올려 달라고 요청한다.

| 문서 | 내용 |
|---|---|
| `TRENDCOACH_RECORD_REDESIGN_20261207.md` | 앱 성적표 광고형 재디자인 |
| `TRENDCOACH_INTRO_FLUTTER_20261207.md` | 인트로 구현 + 모션 2차 레드팀 반영 |
| `TRENDCOACH_INTRO_REDTEAM_20261207.md` | 레드팀 지적 사항 |
| `TRENDCOACH_INTRO_PAYWALL_20261207.md` | 인트로 문구 |
| `COACH_MEMBERSHIP_REVEAL_20261207.md` | 회원제·72시간 공개 고정·업적 성적표 |
| `COACH_PICK_BACKTEST_20261207.md` | 백테스트 |
| `COACH_PICK_UI_20261207.md` | 픽 UI |
| `AI_COACH_CHAT_BACKEND_20261204.md` | 챗봇 백엔드·원가·검증 |
| `APPLE_IAP_PURCHASE_B44_20261204.md` | iOS 결제 검증 |
| `TRENDCOACH_APP_DESIGN_20261204.md` | 앱 디자인 |
| `LEAGUE_PICKER_REDESIGN_20261204.md` | 리그 선택 개편 |
| `KSM_LEAGUE_EXPANSION_20261204.md` | KSM 리그 확장 |

## 11. 현재 상태 (2026-12-10)

- 마지막 커밋: `feat(trendcoach): 성적표 광고형 재디자인 …` — 회원제, 인트로, 성적표 모두 푸시 완료.
- 작업 트리에 남은 변경: `next-env.d.ts`(커밋 제외), `Claude outputs/`(커밋 제외).
- 운영 Vercel 배포 반영됨. 비회원 `/api/coach/matches`는 잠김 응답을 준다.
