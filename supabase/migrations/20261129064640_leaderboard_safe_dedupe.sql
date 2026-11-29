create or replace view public.leaderboard_daily
with (security_invoker = true)
as
with user_bests as (
  select
    entry.result_id,
    entry.display_name,
    entry.mode_seconds,
    entry.wpm,
    entry.raw_wpm,
    entry.accuracy,
    entry.consistency,
    entry.completed_at,
    entry.profile_handle,
    entry.tag,
    entry.tag_description,
    row_number() over (
      partition by entry.profile_handle, entry.mode_seconds
      order by entry.wpm desc, entry.accuracy desc, entry.completed_at asc
    ) as personal_rank
  from public.leaderboard_entries as entry
  where entry.completed_at >= date_trunc('day', now())
), ranked as (
  select
    dense_rank() over (
      partition by mode_seconds
      order by wpm desc, accuracy desc, completed_at asc
    ) as rank,
    *
  from user_bests
  where personal_rank = 1
)
select
  rank,
  result_id,
  display_name,
  mode_seconds,
  wpm,
  raw_wpm,
  accuracy,
  consistency,
  completed_at,
  profile_handle,
  tag,
  tag_description
from ranked;

create or replace view public.leaderboard_all_time
with (security_invoker = true)
as
with user_bests as (
  select
    entry.result_id,
    entry.display_name,
    entry.mode_seconds,
    entry.wpm,
    entry.raw_wpm,
    entry.accuracy,
    entry.consistency,
    entry.completed_at,
    entry.profile_handle,
    entry.tag,
    entry.tag_description,
    row_number() over (
      partition by entry.profile_handle, entry.mode_seconds
      order by entry.wpm desc, entry.accuracy desc, entry.completed_at asc
    ) as personal_rank
  from public.leaderboard_entries as entry
), ranked as (
  select
    dense_rank() over (
      partition by mode_seconds
      order by wpm desc, accuracy desc, completed_at asc
    ) as rank,
    *
  from user_bests
  where personal_rank = 1
)
select
  rank,
  result_id,
  display_name,
  mode_seconds,
  wpm,
  raw_wpm,
  accuracy,
  consistency,
  completed_at,
  profile_handle,
  tag,
  tag_description
from ranked;
