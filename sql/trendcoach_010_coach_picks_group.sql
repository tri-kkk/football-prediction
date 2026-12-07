-- trendcoach_010_coach_picks_group.sql
-- 픽을 기록할 때의 리그 구분(주요/참고). 화면 라벨("참고 리그 · 정확도 낮음/표본 적음")에 쓴다.
alter table public.coach_picks
  add column if not exists league_group text check (league_group in ('main','ref_low','ref_small'));
