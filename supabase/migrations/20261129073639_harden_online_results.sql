create index if not exists leaderboard_entries_user_id_idx
  on public.leaderboard_entries (user_id);

do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    execute 'revoke execute on function public.rls_auto_enable() from public, anon, authenticated';
  end if;
end;
$$;

create or replace function public.submit_typing_result(p_result jsonb)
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
  v_samples jsonb;
  v_timing_count integer := 0;
  v_timing_deviation numeric;
  v_scoring_count integer := 0;
  v_correct_count integer := 0;
  v_raw_chars numeric;
  v_wpm_chars numeric;
  v_expected_accuracy numeric;
  v_sample_count integer := 0;
  v_sample_mean numeric;
  v_sample_deviation numeric;
  v_cv numeric;
  v_curve numeric;
  v_expected_consistency numeric;
  v_final_character_count integer;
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
  v_samples := coalesce(p_result -> 'samples', '[]'::jsonb);
  v_final_character_count :=
    (p_result #>> '{counts,correct}')::integer +
    (p_result #>> '{counts,incorrect}')::integer +
    (p_result #>> '{counts,extra}')::integer;

  select * into v_existing
  from public.typing_results
  where user_id = v_user_id
    and (id = v_id or (test_id = v_test_id and completed_at = v_completed_at))
  limit 1;
  if found then
    return query select v_existing.id, v_existing.anti_cheat_status, v_existing.rejection_reason;
    return;
  end if;

  if (
    select count(*)
    from public.typing_results
    where user_id = v_user_id and created_at >= now() - interval '1 minute'
  ) >= 120 then
    raise exception 'submission rate limit exceeded' using errcode = 'P0001';
  end if;

  if v_test_id is null or char_length(v_test_id) not between 1 and 200
    or v_id is null
    or v_started_at is null
    or v_completed_at is null
    or v_duration not between 1 and 3600000
    or v_mode not in ('time', 'words', 'quote', 'zen')
    or v_mode_value is null or char_length(v_mode_value) not between 1 and 32
    or v_wpm not between 0 and 1000
    or v_raw not between 0 and 1000
    or v_accuracy not between 0 and 100
    or v_consistency not between 0 and 100
    or v_completed_at < v_started_at
    or v_completed_at > now() + interval '5 minutes'
    or abs(extract(epoch from (v_completed_at - v_started_at)) * 1000 - v_duration) > 5000
    or (p_result #>> '{counts,correct}')::integer < 0
    or (p_result #>> '{counts,incorrect}')::integer < 0
    or (p_result #>> '{counts,extra}')::integer < 0
    or (p_result #>> '{counts,missed}')::integer < 0
    or v_final_character_count is null
    or (p_result #>> '{counts,missed}') is null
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
    elsif jsonb_typeof(v_log) <> 'array' or jsonb_array_length(v_log) > 10000 then
      v_status := 'rejected'; v_reason := 'invalid_keystroke_log';
    elsif exists (
      select 1
      from jsonb_array_elements(v_log) as log(entry)
      where jsonb_typeof(entry) <> 'object'
        or coalesce(entry ->> 'type', '') not in ('character', 'space', 'backspace')
        or jsonb_typeof(entry -> 't') is distinct from 'number'
        or (entry ->> 'type' = 'character'
          and char_length(coalesce(entry ->> 'value', '')) <> 1)
        or (entry ->> 'type' in ('character', 'space')
          and jsonb_typeof(entry -> 'correct') is distinct from 'boolean')
    ) then
      v_status := 'rejected'; v_reason := 'invalid_keystroke_log';
    elsif jsonb_typeof(v_samples) <> 'array' then
      v_status := 'rejected'; v_reason := 'sample_mismatch';
    elsif exists (
      select 1
      from jsonb_array_elements(v_samples) as sample(entry)
      where jsonb_typeof(entry) <> 'object'
        or jsonb_typeof(entry -> 'rawPerSecond') is distinct from 'number'
    ) then
      v_status := 'rejected'; v_reason := 'sample_mismatch';
    else
      select
        count(*) filter (where entry ->> 'type' in ('character', 'space')),
        count(*) filter (
          where entry ->> 'type' in ('character', 'space')
            and (entry ->> 'correct')::boolean
        )
      into v_scoring_count, v_correct_count
      from jsonb_array_elements(v_log) as log(entry);

      v_raw_chars := v_raw::numeric * v_duration / 12000;
      v_wpm_chars := v_wpm::numeric * v_duration / 12000;
      v_expected_accuracy := case
        when v_scoring_count = 0 then 100
        else 100::numeric * v_correct_count / v_scoring_count
      end;

      select count(*), avg((entry ->> 'rawPerSecond')::numeric),
             stddev_pop((entry ->> 'rawPerSecond')::numeric)
      into v_sample_count, v_sample_mean, v_sample_deviation
      from jsonb_array_elements(v_samples) as sample(entry);

      if coalesce(v_sample_mean, 0) = 0 then
        v_expected_consistency := 0;
      else
        v_cv := coalesce(v_sample_deviation, 0) / v_sample_mean;
        v_curve := least(20, v_cv + power(v_cv, 3) / 3 + power(v_cv, 5) / 5);
        v_expected_consistency := 100 * (1 - ((exp(2 * v_curve) - 1) / (exp(2 * v_curve) + 1)));
      end if;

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

      if exists (
        select 1 from jsonb_array_elements(v_log) as log(entry)
        where (entry ->> 't')::numeric < 0
          or (entry ->> 't')::numeric > v_duration + 250
      ) then
        v_status := 'rejected'; v_reason := 'invalid_keystroke_log';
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
      elsif v_timing_count < 19 then
        v_status := 'rejected'; v_reason := 'insufficient_timing_data';
      elsif v_wpm >= 80 and coalesce(v_timing_deviation, 0) < 3 then
        v_status := 'rejected'; v_reason := 'timing_variance_too_low';
      elsif abs(v_scoring_count - v_raw_chars) > 1
        or abs(v_accuracy - v_expected_accuracy) > 0.15
        or v_wpm_chars > v_correct_count + 1
        or v_final_character_count > v_scoring_count
      then
        v_status := 'rejected'; v_reason := 'metric_mismatch';
      elsif v_sample_count <> v_seconds
        or abs(coalesce(v_sample_mean, 0) - v_raw) > 0.2
        or abs(coalesce(v_expected_consistency, 0) - v_consistency) > 0.25
      then
        v_status := 'rejected'; v_reason := 'sample_mismatch';
      elsif v_accuracy = 100 and
        (p_result #>> '{counts,incorrect}')::integer +
        (p_result #>> '{counts,extra}')::integer > 0
      then
        v_status := 'rejected'; v_reason := 'impossible_accuracy';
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
    and entry.completed_at < date_trunc('day', now()) + interval '1 day'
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

grant select on public.leaderboard_daily to anon, authenticated;
