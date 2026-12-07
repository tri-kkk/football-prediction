-- trendcoach_012_pick_reveal.sql
-- 공개 고정: 각 경기는 킥오프 72시간 전(이후 처음 기준을 넘는 순간)에 멤버에게 공개되고, 그 순간의 픽으로 고정된다.
-- 화면·담기·성적표 채점은 고정된 값(revealed_*)을 쓴다. pick·tier 등 기존 컬럼은 킥오프 직전까지 계속 갱신되는 '현재 모델' 값.
alter table public.coach_picks
  add column if not exists revealed_at    timestamptz,
  add column if not exists revealed_pick  text check (revealed_pick in ('HOME','DRAW','AWAY')),
  add column if not exists revealed_prob  numeric(5,4),
  add column if not exists revealed_tier  text check (revealed_tier in ('strong','likely')),
  add column if not exists revealed_model jsonb,          -- { home, draw, away } 공개 순간 모델 확률
  add column if not exists revealed_hit   boolean;        -- 고정 픽 기준 채점(VOID 는 null)
create index if not exists coach_picks_revealed_idx on public.coach_picks (kickoff) where revealed_at is not null;
