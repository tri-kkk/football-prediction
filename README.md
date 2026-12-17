# blog-queue (플픽 네이버 블로그 발행 대기열)

클라우드 Claude가 원고를 발행 패키지로 만들어 이 브랜치에 올린다. PC의 scripts/naver-auto-poster/publish/run_queue.py --fetch 가 아직 없는 패키지만 가져가 queue/ 에 넣는다.

queue/<id>/post.json + PNG
- id: YYYYMMDD-HHMM-슬러그 (예약 시각 순)
- 필드: id, title, category("상위 > 하위"), visibility, reserve_at(ISO +09:00, 10분 단위), kickoff_at(없으면 null), hashtags[], blocks[], source
- blocks: note{text} (광고 표기·고지, 작은 회색 글씨) / paragraph{text,bold[],links[{text,url}]?} / quote{text} / heading{text} / subheading{text} / bullets{items[{text,bold[]}]} / divider / image{file,link?,cover?}
- md2pkg.py: 원고 md를 이 형식으로 바꾸는 변환기
