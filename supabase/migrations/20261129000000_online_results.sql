create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'typist' check (char_length(display_name) between 1 and 40),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.typing_results (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  test_id text not null check (char_length(test_id) between 1 and 200),
  started_at timestamptz not null,
  completed_at timestamptz not null,
  duration_ms integer not null check (duration_ms between 1 and 3600000),
  mode text not null check (mode in ('time', 'words', 'quote', 'zen')),
  mode_value text not null check (char_length(mode_value) between 1 and 32),
  wpm real not null check (wpm between 0 and 1000),
  raw_wpm real not null check (raw_wpm between 0 and 1000),
  accuracy real not null check (accuracy between 0 and 100),
  consistency real not null check (consistency between 0 and 100),
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  anti_cheat_status text not null check (anti_cheat_status in ('accepted', 'not_eligible', 'rejected')),
  rejection_reason text,
  created_at timestamptz not null default now(),
  unique (user_id, test_id, completed_at)
);

create table public.leaderboard_entries (
  result_id uuid primary key references public.typing_results(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 40),
  mode_seconds smallint not null check (mode_seconds in (15, 60)),
  wpm real not null check (wpm between 0 and 350),
  raw_wpm real not null check (raw_wpm between 0 and 400),
  accuracy real not null check (accuracy between 0 and 100),
  consistency real not null check (consistency between 0 and 100),
  completed_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index typing_results_user_completed_idx
  on public.typing_results (user_id, completed_at desc);
create index leaderboard_mode_completed_wpm_idx
  on public.leaderboard_entries (mode_seconds, completed_at desc, wpm desc);
create index leaderboard_all_time_idx
  on public.leaderboard_entries (mode_seconds, wpm desc, completed_at asc);

alter table public.profiles enable row level security;
alter table public.typing_results enable row level security;
alter table public.leaderboard_entries enable row level security;

create policy "profiles_select_own" on public.profiles
  for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "results_select_own" on public.typing_results
  for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "leaderboard_public_read" on public.leaderboard_entries
  for select to anon, authenticated
  using (true);

grant select, update on public.profiles to authenticated;
grant select on public.typing_results to authenticated;
grant select on public.leaderboard_entries to anon, authenticated;

create function public.handle_new_keysmash_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  candidate text;
begin
  candidate := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'user_name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'typist'
  );
  insert into public.profiles (user_id, display_name)
  values (new.id, left(candidate, 40));
  return new;
end;
$$;

revoke execute on function public.handle_new_keysmash_user() from public, anon, authenticated;

create trigger on_auth_user_created_keysmash
  after insert on auth.users
  for each row execute function public.handle_new_keysmash_user();

create function public.submit_typing_result(p_result jsonb)
returns table (result_id uuid, leaderboard_status text, reason text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_id uuid;
  v_test_id text;
  v_started_at timestamptz;
  v_completed_at timestamptz;
  v_duration integer;
  v_mode text;
  v_mode_value text;
  v_seconds integer;
  v_wpm real;
  v_raw real;
  v_accuracy real;
  v_consistency real;
  v_status text := 'not_eligible';
  v_reason text;
  v_log jsonb;
  v_timing_count integer := 0;
  v_timing_deviation numeric;
  v_display_name text;
  v_existing public.typing_results%rowtype;
begin
  if v_user_id is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;

  if jsonb_typeof(p_result) <> 'object' then
    raise exception 'result must be an object' using errcode = '22023';
  end if;

  v_id := (p_result ->> 'id')::uuid;
  v_test_id := p_result ->> 'testId';
  v_started_at := (p_result ->> 'startedAt')::timestamptz;
  v_completed_at := (p_result ->> 'completedAt')::timestamptz;
  v_duration := (p_result ->> 'durationMs')::integer;
  v_mode := p_result #>> '{config,mode}';
  v_mode_value := p_result #>> '{config,value}';
  v_wpm := (p_result #>> '{metrics,wpm}')::real;
  v_raw := (p_result #>> '{metrics,raw}')::real;
  v_accuracy := (p_result #>> '{metrics,accuracy}')::real;
  v_consistency := (p_result #>> '{metrics,consistency}')::real;
  v_log := coalesce(p_result -> 'keystrokeLog', '[]'::jsonb);

  select * into v_existing
  from public.typing_results
  where user_id = v_user_id
    and (id = v_id or (test_id = v_test_id and completed_at = v_completed_at))
  limit 1;
  if found then
    return query select v_existing.id, v_existing.anti_cheat_status, v_existing.rejection_reason;
    return;
  end if;

  if v_test_id is null or char_length(v_test_id) not between 1 and 200
    or v_duration not between 1 and 3600000
    or v_mode not in ('time', 'words', 'quote', 'zen')
    or v_mode_value is null or char_length(v_mode_value) not between 1 and 32
    or v_wpm not between 0 and 1000
    or v_raw not between 0 and 1000
    or v_accuracy not between 0 and 100
    or v_consistency not between 0 and 100
    or v_completed_at < v_started_at
    or abs(extract(epoch from (v_completed_at - v_started_at)) * 1000 - v_duration) > 5000
  then
    raise exception 'invalid result payload' using errcode = '22023';
  end if;

  if v_mode = 'time' and v_mode_value in ('15', '60') then
    v_seconds := v_mode_value::integer;
    v_status := 'accepted';
    if v_duration < v_seconds * 950 or v_duration > v_seconds * 1100 then
      v_status := 'rejected'; v_reason := 'duration_out_of_range';
    elsif v_wpm > 350 or v_raw > 400 then
      v_status := 'rejected'; v_reason := 'speed_cap_exceeded';
    elsif v_wpm > v_raw + 0.5 then
      v_status := 'rejected'; v_reason := 'wpm_exceeds_raw';
    elsif v_accuracy = 100 and
      coalesce((p_result #>> '{counts,incorrect}')::integer, 0) +
      coalesce((p_result #>> '{counts,extra}')::integer, 0) > 0 then
      v_status := 'rejected'; v_reason := 'impossible_accuracy';
    elsif jsonb_typeof(v_log) <> 'array' or jsonb_array_length(v_log) > 10000 then
      v_status := 'rejected'; v_reason := 'invalid_keystroke_log';
    else
      with timing as (
        select ordinality, (entry ->> 't')::numeric as t
        from jsonb_array_elements(v_log) with ordinality as log(entry, ordinality)
        where entry ->> 'type' in ('character', 'space')
      ), deltas as (
        select t - lag(t) over (order by ordinality) as delta
        from timing
      )
      select count(delta), stddev_pop(delta)
        into v_timing_count, v_timing_deviation
      from deltas where delta is not null and delta >= 0;

      if v_timing_count < 19 then
        v_status := 'rejected'; v_reason := 'insufficient_timing_data';
      elsif v_wpm >= 80 and coalesce(v_timing_deviation, 0) < 3 then
        v_status := 'rejected'; v_reason := 'timing_variance_too_low';
      elsif exists (
        select 1
        from (
          select (entry ->> 't')::numeric as t,
                 lag((entry ->> 't')::numeric) over (order by ordinality) as previous_t
          from jsonb_array_elements(v_log) with ordinality as log(entry, ordinality)
        ) ordered
        where previous_t is not null and t < previous_t
      ) then
        v_status := 'rejected'; v_reason := 'non_monotonic_timing';
      end if;
    end if;
  end if;

  insert into public.typing_results (
    id, user_id, test_id, started_at, completed_at, duration_ms,
    mode, mode_value, wpm, raw_wpm, accuracy, consistency,
    payload, anti_cheat_status, rejection_reason
  ) values (
    v_id, v_user_id, v_test_id, v_started_at, v_completed_at, v_duration,
    v_mode, v_mode_value, v_wpm, v_raw, v_accuracy, v_consistency,
    p_result, v_status, v_reason
  );

  if v_status = 'accepted' then
    select display_name into v_display_name from public.profiles where user_id = v_user_id;
    insert into public.leaderboard_entries (
      result_id, user_id, display_name, mode_seconds, wpm, raw_wpm,
      accuracy, consistency, completed_at
    ) values (
      v_id, v_user_id, coalesce(v_display_name, 'typist'), v_seconds, v_wpm, v_raw,
      v_accuracy, v_consistency, v_completed_at
    );
  end if;

  return query select v_id, v_status, v_reason;
exception
  when data_exception or invalid_text_representation or numeric_value_out_of_range then
    raise exception 'invalid result payload' using errcode = '22023';
end;
$$;

revoke all on function public.submit_typing_result(jsonb) from public, anon;
grant execute on function public.submit_typing_result(jsonb) to authenticated;

create view public.leaderboard_daily
with (security_invoker = true)
as
select
  dense_rank() over (partition by mode_seconds order by wpm desc, accuracy desc, completed_at asc) as rank,
  result_id,
  display_name,
  mode_seconds,
  wpm,
  raw_wpm,
  accuracy,
  consistency,
  completed_at
from public.leaderboard_entries
where completed_at >= date_trunc('day', now());

create view public.leaderboard_all_time
with (security_invoker = true)
as
select
  dense_rank() over (partition by mode_seconds order by wpm desc, accuracy desc, completed_at asc) as rank,
  result_id,
  display_name,
  mode_seconds,
  wpm,
  raw_wpm,
  accuracy,
  consistency,
  completed_at
from public.leaderboard_entries;

grant select on public.leaderboard_daily, public.leaderboard_all_time to anon, authenticated;
