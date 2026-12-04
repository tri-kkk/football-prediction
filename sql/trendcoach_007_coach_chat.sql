-- TrendCoach AI 코치 챗봇: 뱅크롤 서버 저장 + 일 메시지 한도
-- 실행: Supabase SQL Editor 에서 한 번. 여러 번 실행해도 안전(if not exists / or replace).

-- ── 1) 코치 프로필 (지금 브라우저 localStorage 의 coach_unit 을 서버로) ──
create table if not exists public.coach_profiles (
  user_id           uuid primary key references public.users(id) on delete cascade,
  unit_stake        integer not null default 15000 check (unit_stake > 0),   -- 단위 베팅(원)
  bankroll          integer check (bankroll is null or bankroll > 0),        -- 총 뱅크롤(원)
  daily_loss_limit  integer check (daily_loss_limit is null or daily_loss_limit > 0), -- 일 손실 한도(원)
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

alter table public.coach_profiles enable row level security;
drop policy if exists "own_profile_select" on public.coach_profiles;
drop policy if exists "own_profile_upsert" on public.coach_profiles;
drop policy if exists "own_profile_update" on public.coach_profiles;
create policy "own_profile_select" on public.coach_profiles for select using (auth.uid() = user_id);
create policy "own_profile_upsert" on public.coach_profiles for insert with check (auth.uid() = user_id);
create policy "own_profile_update" on public.coach_profiles for update using (auth.uid() = user_id);

-- ── 2) 채팅 사용량 (KST 날짜별 메시지 수 + 토큰 = 원가 측정용) ──
-- 대화 내용은 저장하지 않는다(개인정보 최소화). 숫자만 남긴다.
create table if not exists public.coach_chat_usage (
  user_id        uuid not null references public.users(id) on delete cascade,
  day            date not null,
  messages       integer not null default 0,
  input_tokens   bigint  not null default 0,
  output_tokens  bigint  not null default 0,
  primary key (user_id, day)
);
alter table public.coach_chat_usage enable row level security;  -- 정책 없음 = 서버(service role)만 접근

-- 한도 안에서 1회 차감. 차감 후 오늘 사용 수를 돌려주고, 한도 초과면 null.
create or replace function public.coach_chat_take(p_user uuid, p_limit integer)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_day   date := (now() at time zone 'Asia/Seoul')::date;
  v_count integer;
begin
  if p_limit < 1 then
    return null;
  end if;
  insert into coach_chat_usage (user_id, day, messages)
  values (p_user, v_day, 1)
  on conflict (user_id, day) do update
    set messages = coach_chat_usage.messages + 1
    where coach_chat_usage.messages < p_limit
  returning messages into v_count;
  return v_count;
end;
$$;

-- LLM 호출 실패 시 차감 되돌리기
create or replace function public.coach_chat_refund(p_user uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update coach_chat_usage
     set messages = greatest(messages - 1, 0)
   where user_id = p_user
     and day = (now() at time zone 'Asia/Seoul')::date;
$$;

-- 토큰 누적 (메시지당 원가 = 토큰 합 ÷ messages)
create or replace function public.coach_chat_add_tokens(p_user uuid, p_in integer, p_out integer)
returns void
language sql
security definer
set search_path = public
as $$
  update coach_chat_usage
     set input_tokens = input_tokens + greatest(p_in, 0),
         output_tokens = output_tokens + greatest(p_out, 0)
   where user_id = p_user
     and day = (now() at time zone 'Asia/Seoul')::date;
$$;

revoke all on function public.coach_chat_take(uuid, integer)        from public, anon, authenticated;
revoke all on function public.coach_chat_refund(uuid)                from public, anon, authenticated;
revoke all on function public.coach_chat_add_tokens(uuid, integer, integer) from public, anon, authenticated;
grant execute on function public.coach_chat_take(uuid, integer)        to service_role;
grant execute on function public.coach_chat_refund(uuid)                to service_role;
grant execute on function public.coach_chat_add_tokens(uuid, integer, integer) to service_role;

-- 확인
-- select * from coach_profiles limit 5;
-- select day, count(*) users, sum(messages) msgs, sum(input_tokens) tin, sum(output_tokens) tout
--   from coach_chat_usage group by day order by day desc limit 14;
