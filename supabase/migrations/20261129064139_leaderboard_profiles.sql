alter table public.profiles
  add column handle text,
  add column tag text,
  add column tag_description text;

update public.profiles
set
  handle = left(coalesce(nullif(trim(both '-' from regexp_replace(lower(display_name), '[^a-z0-9]+', '-', 'g')), ''), 'typist'), 40)
    || '-' || left(replace(user_id::text, '-', ''), 8),
  tag = 'FIRST WAVE',
  tag_description = 'Joined KEYSMASH during its first public wave.';

alter table public.profiles
  alter column handle set not null,
  add constraint profiles_handle_unique unique (handle),
  add constraint profiles_handle_format check (handle ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' and char_length(handle) between 3 and 64),
  add constraint profiles_tag_length check (tag is null or char_length(tag) between 1 and 32),
  add constraint profiles_tag_description_length check (tag_description is null or char_length(tag_description) between 1 and 160);

revoke update on table public.profiles from authenticated;
grant update (display_name) on table public.profiles to authenticated;

create or replace function public.handle_new_keysmash_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  candidate text;
  candidate_handle text;
begin
  candidate := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'user_name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'typist'
  );
  candidate_handle := left(
    coalesce(nullif(trim(both '-' from regexp_replace(lower(candidate), '[^a-z0-9]+', '-', 'g')), ''), 'typist'),
    40
  ) || '-' || left(replace(new.id::text, '-', ''), 8);

  insert into public.profiles (user_id, display_name, handle)
  values (new.id, left(candidate, 40), candidate_handle);
  return new;
end;
$$;

revoke execute on function public.handle_new_keysmash_user() from public, anon, authenticated;

alter table public.leaderboard_entries
  add column profile_handle text,
  add column tag text,
  add column tag_description text;

update public.leaderboard_entries as entry
set
  profile_handle = profile.handle,
  tag = profile.tag,
  tag_description = profile.tag_description
from public.profiles as profile
where profile.user_id = entry.user_id;

alter table public.leaderboard_entries
  alter column profile_handle set not null;

create function public.fill_leaderboard_identity()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  select profile.handle, profile.tag, profile.tag_description
  into new.profile_handle, new.tag, new.tag_description
  from public.profiles as profile
  where profile.user_id = new.user_id;
  return new;
end;
$$;

revoke execute on function public.fill_leaderboard_identity() from public, anon, authenticated;

create trigger fill_keysmash_leaderboard_identity
  before insert on public.leaderboard_entries
  for each row execute function public.fill_leaderboard_identity();

grant select (profile_handle, tag, tag_description)
  on table public.leaderboard_entries to anon, authenticated;

create or replace view public.leaderboard_daily
with (security_invoker = true)
as
with user_bests as (
  select
    entry.*,
    row_number() over (
      partition by entry.user_id, entry.mode_seconds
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
    entry.*,
    row_number() over (
      partition by entry.user_id, entry.mode_seconds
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

create function public.get_keysmash_public_profile(p_handle text)
returns table (
  handle text,
  display_name text,
  tag text,
  tag_description text,
  joined_at timestamptz,
  tests_completed bigint,
  time_typed_ms bigint,
  average_wpm real,
  average_accuracy real,
  best_15_wpm real,
  best_15_accuracy real,
  best_60_wpm real,
  best_60_accuracy real,
  leaderboard_15_rank bigint,
  leaderboard_60_rank bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    profile.handle,
    profile.display_name,
    profile.tag,
    profile.tag_description,
    profile.created_at,
    coalesce(summary.tests_completed, 0),
    coalesce(summary.time_typed_ms, 0),
    summary.average_wpm,
    summary.average_accuracy,
    best_15.wpm,
    best_15.accuracy,
    best_60.wpm,
    best_60.accuracy,
    rank_15.rank,
    rank_60.rank
  from public.profiles as profile
  left join lateral (
    select
      count(*) as tests_completed,
      coalesce(sum(result.duration_ms), 0)::bigint as time_typed_ms,
      avg(result.wpm)::real as average_wpm,
      avg(result.accuracy)::real as average_accuracy
    from public.typing_results as result
    where result.user_id = profile.user_id
      and result.anti_cheat_status <> 'rejected'
  ) as summary on true
  left join lateral (
    select result.wpm, result.accuracy
    from public.typing_results as result
    where result.user_id = profile.user_id
      and result.mode = 'time'
      and result.mode_value = '15'
      and result.anti_cheat_status = 'accepted'
    order by result.wpm desc, result.accuracy desc, result.completed_at asc
    limit 1
  ) as best_15 on true
  left join lateral (
    select result.wpm, result.accuracy
    from public.typing_results as result
    where result.user_id = profile.user_id
      and result.mode = 'time'
      and result.mode_value = '60'
      and result.anti_cheat_status = 'accepted'
    order by result.wpm desc, result.accuracy desc, result.completed_at asc
    limit 1
  ) as best_60 on true
  left join public.leaderboard_all_time as rank_15
    on rank_15.profile_handle = profile.handle and rank_15.mode_seconds = 15
  left join public.leaderboard_all_time as rank_60
    on rank_60.profile_handle = profile.handle and rank_60.mode_seconds = 60
  where profile.handle = lower(p_handle)
  limit 1;
$$;

revoke all on function public.get_keysmash_public_profile(text) from public;
grant execute on function public.get_keysmash_public_profile(text) to anon, authenticated;

comment on function public.get_keysmash_public_profile(text) is
  'Public KEYSMASH profile summary. Intentionally exposes only display identity and aggregate typing statistics.';
