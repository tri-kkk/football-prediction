-- trendcoach_009_coach_picks.sql
-- 코치가 공개한 픽을 경기 시작 직전 상태로 기록하고, 경기 후 맞음/틀림을 채점한다.
-- 등급별·리그별 "실제 적중률"의 근거 데이터. 서버(service role)만 읽고 쓴다.
create table if not exists public.coach_picks (
  match_id      text primary key,               -- API-Football fixture id
  league        text not null,                  -- 코치 리그 코드 (PL, KL1 ...)
  kickoff       timestamptz not null,
  home          text,
  away          text,
  home_id       int,
  away_id       int,
  pick          text not null check (pick in ('HOME','DRAW','AWAY')), -- 모델이 가장 높게 본 쪽
  pick_prob     numeric(5,4) not null,          -- 그 쪽의 모델 확률 (0~1)
  model_home    numeric(5,4),
  model_draw    numeric(5,4),
  model_away    numeric(5,4),
  tier          text check (tier in ('strong','likely')), -- 공개 단계(매우 유력·유력), null = 비공개
  grade         text,                           -- 기존 시그널 등급(참고용)
  score         numeric(5,1),
  first_seen_at timestamptz not null default now(),
  updated_at    timestamptz not null default now(), -- 마지막 스냅샷(킥오프 전까지만 갱신)
  result        text check (result in ('HOME','DRAW','AWAY','VOID')),
  hit           boolean,                        -- VOID 는 null
  home_score    int,                            -- 90분 기준
  away_score    int,
  settled_at    timestamptz
);
create index if not exists coach_picks_kickoff_idx on public.coach_picks (kickoff);
create index if not exists coach_picks_unsettled_idx on public.coach_picks (kickoff) where settled_at is null;
create index if not exists coach_picks_tier_idx on public.coach_picks (tier, league) where settled_at is not null;
alter table public.coach_picks enable row level security; -- 정책 없음 = 클라이언트 접근 불가
