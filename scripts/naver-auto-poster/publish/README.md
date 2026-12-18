# 플픽 블로그 발행 자동화 (publish/)

디버그 Chrome(9222, `%USERPROFILE%\ChromeDebug`, 네이버 로그인 유지)에 붙어 글 패키지를 올린다.

## 글 패키지
`scripts/naver-auto-poster/queue/<id>/` = `post.json` + 이미지 파일

```json
{
  "title": "글 제목",
  "category": "플픽 매치 노트 > 유럽 리그",
  "visibility": "public",
  "reserve_at": "2026-12-19T12:00:00+09:00",
  "kickoff_at": "2026-12-20T04:30:00+09:00",
  "hashtags": ["플픽", "분데스리가"],
  "blocks": [
    {"type": "note", "text": "이 글에는 승부예측 게임 '스포라이브' 광고가 포함되어 있습니다."},
    {"type": "image", "file": "thumb.png"},
    {"type": "quote", "text": "첫 줄\n둘째 줄"},
    {"type": "heading", "text": "핵심 숫자"},
    {"type": "subheading", "text": "1. 작은 소제목"},
    {"type": "paragraph", "text": "**굵게** 구간이 있는 문단"},
    {"type": "bullets", "items": ["항목 **굵게**", "항목"]},
    {"type": "divider"},
    {"type": "image", "file": "banner.png", "link": "https://m.spolive.com/..."},
    {"type": "paragraph", "text": "스포라이브 바로가기 모바일 | PC",
     "links": [{"text": "모바일", "url": "https://m..."}, {"text": "PC", "url": "https://..."}]},
    {"type": "blank"}
  ]
}
```
- 첫 이미지가 대표 이미지. `reserve_at` 분은 10분 단위(네이버 칸이 00~50).
- 굵게는 `**…**`. 글자 링크는 블록의 `links`(본문에 같은 글자가 있어야 함, 첫 번째만 링크).
- `kickoff_at`을 넣으면 예약 시각이 킥오프 3시간 전보다 늦을 때 거부.

## 실행
```
python publish.py ../queue/<id> --check-only        # 점검만
python publish.py ../queue/<id>                     # 임시저장(기본)
python publish.py ../queue/<id> --reserve           # 예약 발행
python run_queue.py [--fetch] [--reserve]           # 큐 전체
```
- 발행 전 점검(checks.py): 금지어(배당, 베팅, 수익, 환전, 충전, 당첨, 보너스, 텔레그램, 트렌드사커, AI 확률), 이모지, 보이는 URL,
  스포라이브 언급 시 광고·등급분류·청소년이용불가 문구, reserve_at 과거·10분 이내 거부.
- 끝 코드 0 성공 / 1 점검 실패 / 2 오류 / 3 사람 확인 필요(로그인 풀림·캡차·화면 변경). 3이면 PC 화면에 알림 창.
- 오류가 나면 하던 내용은 임시저장으로 남긴다(로그인 풀림·캡차 제외).
- 결과: `log.jsonl`, 캡처 `screens/`, 상태 `status.json`, 모니터 `dashboard.html`(1분 자동 새로고침).

## 클라우드에서 만든 패키지 받기
클라우드 세션이 GitHub `blog-queue` 브랜치의 `queue/<id>/`에 패키지를 푸시하면,
`run_queue.py --fetch`가 그 브랜치에서 아직 없는 id만 꺼내 온다(작업 폴더·현재 브랜치는 안 건드림).

## 작업 스케줄러
`setup_task.ps1`을 오스카님이 실행하면 매일 10:30, 16:30에 `run_queue_reserve.bat`(받기 + 예약 발행)이 돈다.
PC가 켜져 있고 윈도우에 로그인돼 있어야 한다. ChromeDebug 창이 꺼져 있으면 스크립트가 같은 프로필로 다시 띄운다(최대 30초 대기).
네이버 로그인이 풀려 있으면 끝 코드 3 + 알림 창으로 멈춘다. 연결만 확인: `python run_queue.py --check-connect`.
