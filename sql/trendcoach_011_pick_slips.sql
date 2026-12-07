-- trendcoach_011_pick_slips.sql (운영 적용 2026-12-07)
-- 금액·배당 없이 픽만 담는 조합(1경기 이상). 기존 행(금액 있는 조합)은 그대로 둔다.
alter table public.user_slips alter column stake drop not null;
alter table public.user_slips alter column combined_odds drop not null;
alter table public.user_slips add column if not exists combined_prob numeric(6,4);   -- 모두 맞을 확률(모델)
alter table public.user_slip_legs alter column bet_odds drop not null;
alter table public.user_slip_legs add column if not exists model_prob numeric(5,4);  -- 담을 때 그 쪽 모델 확률
alter table public.user_slip_legs add column if not exists tier text;                -- 담을 때 공개 단계(strong/likely/null)
