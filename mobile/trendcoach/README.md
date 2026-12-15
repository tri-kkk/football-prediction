# TrendCoach 앱 (Flutter)

AI 코치 챗봇 MVP용 네이티브 앱. 기존 TWA(`com.trendsoccer.coach`)를 대체한다.
기획: [AI 코치 챗봇 — 팀 킥오프 논의](https://claude.ai/artifact/WGUxvemKkQ8x4jU8vbByGa)

- Flutter 3.50 (stable) / Dart 3.14 — Material 은 `package:material_ui` 사용
- 상태: Riverpod 3 · 라우팅: go_router · HTTP: dio · 토큰: flutter_secure_storage

## 실행

```bash
cd mobile/trendcoach
flutter pub get
flutter run                                     # 운영 API, 미리보기 채팅
flutter run --dart-define=DEV_TOKEN=<모바일 JWT>  # 기록·리포트까지 실제 데이터
flutter test
```

| dart-define | 기본값 | 용도 |
|---|---|---|
| `API_BASE_URL` | `https://www.trendsoccer.com` | 로컬 서버면 `http://10.0.2.2:3000`(안드로이드 에뮬레이터) |
| `DEV_TOKEN` | 없음 | 소셜 로그인 전 임시 로그인. 설정 화면에서 붙여넣어도 됨 |
| `FAKE_CHAT` | `false` | `true`면 서버 대신 앱 안 미리보기 응답기 사용(서버 없이 화면 확인용) |

## 구조

```
lib/
  main.dart
  app/            앱 셸: 테마, 라우터(탭 4개 코치·경기·내 픽·성적표 + 설정·인트로), 하단 내비
  core/
    auth/         토큰 저장소, AuthController (소셜 로그인은 여기에 추가)
    session/      sessionProvider — GET /api/coach/me 로 로그인·멤버 판정(회원 여부는 여기만 본다)
    locale/       앱 언어(기기 언어 → en/ko, 설정에서 변경), l10nProvider(위젯 밖 문구)
    config/       Env (dart-define)
    domain/       Pick(HOME/DRAW/AWAY) — 문구 없음
    network/      ApiClient(Bearer JWT·X-Coach-Lang 자동 첨부), ApiException(401/402, 오류 종류)
    util/         JSON 파싱, 숫자·날짜 포맷
    widgets/      AsyncView(로딩/로그인 필요/멤버십 필요/오류), 등급 배지
  l10n/           app_en.arb(기준)·app_ko.arb, labels.dart(도메인 값 → 문구)
  features/
    chat/         코치 탭 — 컨트롤러, 저장소(서버/미리보기), 말풍선
    matches/      경기 탭 — /api/coach/matches, 상세 /api/coach/match/[id], 리그 선택
    picks/        내 픽 탭 — 담기 바구니, /api/coach/slips
    record/       성적표 탭 — /api/coach/track-record (로그인 없이 공개)
    intro/        첫 실행 인트로 4장·멤버십 장
    settings/     개발용 토큰, 언어, 연결 정보
```

기능마다 `domain`(모델) → `data`(API 저장소 + Provider) → `application`(상태) → `presentation`(화면) 순서로 의존한다.
숫자(확률·적중률)는 전부 서버 값을 그대로 보여 주고 앱에서 다시 계산하지 않는다.

## 다국어 (영어 기준)

- 기준 문구는 `lib/l10n/app_en.arb`, 한국어는 `app_ko.arb`. 새 문구는 en 에 먼저 넣고 ko 에 같은 키로 넣는다.
  `flutter pub get`/`run`/`test` 때 `app_localizations*.dart` 가 다시 만들어진다(`l10n.yaml`).
- 화면에서는 `context.l10n.키`, 리그 이름은 `context.leagueName(code)`, 단계·픽 문구는 `l10n/labels.dart`.
- 앱 언어: 기기 언어가 한국어면 ko, 그 밖은 en. 설정 › 언어에서 바꿀 수 있다.
- 서버는 `X-Coach-Lang: en` 이면 팀명(team_translations.english_name)·채팅 답변·오류 문구를 영어로 준다.
  헤더가 없으면 한국어(웹과 같음). 서버 쪽은 `lib/coachLang.ts`.
- `test/l10n_test.dart` 가 en/ko 키 일치, 영어 문구의 한글, 금지 문구를 검사한다.

## 채팅 API 계약 (`app/api/coach/chat/route.ts`)

`POST /api/coach/chat` — Bearer JWT 필수

```jsonc
// 요청: 최근 20개 대화 + 이번 질문(마지막)
{ "messages": [ { "role": "user", "content": "맨유 승 2.1에 3만원" } ] }

// 응답
{
  "reply": "이렇게 기록할까요?",
  "cards": [
    { "type": "bet_draft", "draft": { "matchId": "…", "home": "리버풀", "away": "맨유",
      "league": "PL", "kickoff": "…", "pick": "AWAY", "betOdds": 2.1, "stake": 30000 } },
    { "type": "match", "match": { /* /api/coach/matches 항목과 같은 MatchSignal */ } }
  ],
  "usage": { "remaining": 17, "limit": 50, "plan": "member" }   // 요금제별 일 한도
}
// 한도 초과: 429 { error, code: "CHAT_LIMIT", usage: { remaining: 0 } } → 실패 말풍선에 error 표시
```

- 확인 카드의 저장은 채팅 API가 아니라 기존 `POST /api/coach/bets` 로 한다(서버가 시그널 스냅샷 첨부).
- 앱이 모르는 `type` 의 카드는 무시한다(구버전 앱 호환).

## 앱 ID

- Android `applicationId`: `com.trendsoccer.coach` (기존 TWA 를 같은 패키지로 업데이트)
- iOS 번들 ID: `com.trendsoccer.coach`

## 다음 단계

1. ~~백엔드: `/api/coach/chat`, 코치 도구, `coach_profiles`~~ 완료 (설정 화면 뱅크롤 → `/api/coach/profile`)
2. 소셜 로그인: `AuthController` 에 Google·Naver·Apple → `/api/v1/mobile/auth/*`
3. 푸시: FCM·APNs + `/api/v1/mobile/devices`
4. 결제: Google Play / iOS 인앱 구독
