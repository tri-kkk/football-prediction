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
  app/            앱 셸: 테마, 라우터(탭 4개 + 설정), 하단 내비
  core/
    auth/         토큰 저장소, AuthController (소셜 로그인은 여기에 추가)
    config/       Env (dart-define)
    domain/       Pick(HOME/DRAW/AWAY)
    network/      ApiClient(Bearer JWT 자동 첨부), ApiException(401/402 구분)
    util/         JSON 파싱, 숫자·날짜 포맷
    widgets/      AsyncView(로딩/로그인 필요/멤버십 필요/오류), 등급 배지
  features/
    chat/         채팅 탭 — 컨트롤러, 저장소(서버/미리보기), 문장 파서, 말풍선
    matches/      경기 탭 — /api/coach/matches, 상세(추천라인·모델 vs 시장)
    bets/         기록 탭 — /api/coach/bets, 확인 카드(BetConfirmCard)
    report/       리포트 탭 — /api/coach/dashboard, /api/coach/report
    settings/     개발용 토큰, 연결 정보, 뱅크롤 자리
```

기능마다 `domain`(모델) → `data`(API 저장소 + Provider) → `presentation`(화면) 순서로 의존한다.
숫자(확률·배당·ROI)는 전부 서버 값을 그대로 보여 주고 앱에서 다시 계산하지 않는다.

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
