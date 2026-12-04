-- TrendCoach AI 코치: 원가 정밀 측정 + 공용 질문 답변 재사용
-- 실행: Supabase SQL Editor 에서 한 번(코드 배포 전에). 여러 번 실행해도 안전.

-- ── 1) 사용량에 캐시 토큰·비용·캐시 적중 컬럼 ──
-- input_tokens 는 이 배포부터 "캐시가 아닌 기본 입력"만 쌓는다(이전 값은 캐시 포함 합계).
alter table public.coach_chat_usage
  add column if not exists cache_read_tokens  bigint  not null default 0,
  add column if not exists cache_write_tokens bigint  not null default 0,
  add column if not exists cost_usd           numeric(12,6) not null default 0,
  add column if not exists reply_cache_hits   integer not null default 0;

create or replace function public.coach_chat_add_usage(
  p_user uuid, p_in integer, p_cache_read integer, p_cache_write integer, p_out integer,
  p_cost numeric, p_cache_hit boolean
)
returns void
language sql
security definer
set search_path = public
as $$
  update coach_chat_usage
     set input_tokens       = input_tokens + greatest(p_in, 0),
         cache_read_tokens  = cache_read_tokens + greatest(p_cache_read, 0),
         cache_write_tokens = cache_write_tokens + greatest(p_cache_write, 0),
         output_tokens      = output_tokens + greatest(p_out, 0),
         cost_usd           = cost_usd + greatest(p_cost, 0),
         reply_cache_hits   = reply_cache_hits + case when p_cache_hit then 1 else 0 end
   where user_id = p_user
     and day = (now() at time zone 'Asia/Seoul')::date;
$$;

revoke all on function public.coach_chat_add_usage(uuid, integer, integer, integer, integer, numeric, boolean) from public, anon, authenticated;
grant execute on function public.coach_chat_add_usage(uuid, integer, integer, integer, integer, numeric, boolean) to service_role;

-- ── 2) 공용 질문 답변 재사용 (예: "오늘 볼 만한 경기?") ──
-- 개인 기록을 읽지 않은 첫 질문만, 요금제(회원/무료)·질문별로 10분 재사용. 개인정보 없음.
create table if not exists public.coach_chat_reply_cache (
  cache_key   text primary key,          -- sha256(요금제|정규화한 질문)
  reply       text  not null,
  cards       jsonb not null default '[]'::jsonb,
  created_at  timestamptz not null default now()
);
create index if not exists idx_coach_chat_reply_cache_created on public.coach_chat_reply_cache(created_at);
alter table public.coach_chat_reply_cache enable row level security;  -- 정책 없음 = 서버만

-- ── 확인: 일별 메시지당 원가 ──
-- select day, sum(messages) msgs, sum(reply_cache_hits) cache_hits,
--        round(sum(cost_usd), 4) usd, round(sum(cost_usd) / nullif(sum(messages), 0), 5) usd_per_msg
--   from coach_chat_usage group by day order by day desc limit 14;
