begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(16);

insert into auth.users (
  instance_id,
  id,
  aud,
  role,
  email,
  email_confirmed_at,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at
) values
  (
    '00000000-0000-0000-0000-000000000000',
    '10000000-0000-4000-8000-000000000001',
    'authenticated',
    'authenticated',
    'keysmash-a@example.invalid',
    now(),
    '{"provider":"email","providers":["email"]}',
    '{"full_name":"Audit Alpha"}',
    now(),
    now()
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    '20000000-0000-4000-8000-000000000002',
    'authenticated',
    'authenticated',
    'keysmash-b@example.invalid',
    now(),
    '{"provider":"email","providers":["email"]}',
    '{"full_name":"Audit Beta"}',
    now(),
    now()
  );

insert into public.typing_results (
  id,
  user_id,
  test_id,
  started_at,
  completed_at,
  duration_ms,
  mode,
  mode_value,
  wpm,
  raw_wpm,
  accuracy,
  consistency,
  payload,
  anti_cheat_status
) values
  (
    '10000000-0000-4000-8000-000000000011',
    '10000000-0000-4000-8000-000000000001',
    'rls-alpha',
    now() - interval '15 seconds',
    now(),
    15000,
    'time',
    '15',
    60,
    60,
    100,
    100,
    '{}',
    'accepted'
  ),
  (
    '20000000-0000-4000-8000-000000000022',
    '20000000-0000-4000-8000-000000000002',
    'rls-beta',
    now() - interval '30 seconds',
    now(),
    30000,
    'time',
    '30',
    55,
    58,
    97,
    90,
    '{}',
    'not_eligible'
  );

insert into public.leaderboard_entries (
  result_id,
  user_id,
  display_name,
  mode_seconds,
  wpm,
  raw_wpm,
  accuracy,
  consistency,
  completed_at
) values (
  '10000000-0000-4000-8000-000000000011',
  '10000000-0000-4000-8000-000000000001',
  'Audit Alpha',
  15,
  60,
  60,
  100,
  100,
  now()
);

select ok(
  (select relrowsecurity from pg_class where oid = 'public.profiles'::regclass),
  'profiles has RLS enabled'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.typing_results'::regclass),
  'typing_results has RLS enabled'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.leaderboard_entries'::regclass),
  'leaderboard_entries has RLS enabled'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);

select is(
  (select count(*) from public.profiles where user_id = '10000000-0000-4000-8000-000000000001'),
  1::bigint,
  'an authenticated user can read their own profile'
);
select is(
  (select count(*) from public.profiles where user_id = '20000000-0000-4000-8000-000000000002'),
  0::bigint,
  'an authenticated user cannot read another profile'
);
select is(
  (select count(*) from public.typing_results where id = '10000000-0000-4000-8000-000000000011'),
  1::bigint,
  'an authenticated user can read their own result'
);
select is(
  (select count(*) from public.typing_results where id = '20000000-0000-4000-8000-000000000022'),
  0::bigint,
  'an authenticated user cannot read another result'
);
select results_eq(
  $$
    update public.profiles
    set display_name = 'Audit Alpha Updated'
    where user_id = '10000000-0000-4000-8000-000000000001'
    returning 1
  $$,
  $$values (1)$$,
  'an authenticated user can update their own display name'
);
select is_empty(
  $$
    update public.profiles
    set display_name = 'Not Allowed'
    where user_id = '20000000-0000-4000-8000-000000000002'
    returning 1
  $$,
  'an authenticated user cannot update another profile'
);
select throws_ok(
  $$
    insert into public.typing_results (
      id, user_id, test_id, started_at, completed_at, duration_ms, mode,
      mode_value, wpm, raw_wpm, accuracy, consistency, payload, anti_cheat_status
    ) values (
      '10000000-0000-4000-8000-000000000099',
      '10000000-0000-4000-8000-000000000001',
      'forbidden-direct-insert',
      now() - interval '1 second',
      now(),
      1000,
      'zen',
      'free',
      1,
      1,
      100,
      100,
      '{}',
      'not_eligible'
    )
  $$,
  '42501'
);
select throws_ok(
  $$select user_id from public.leaderboard_entries limit 1$$,
  '42501'
);

reset role;
set local role anon;
select set_config('request.jwt.claim.sub', '', true);

select is(
  (select count(*) from public.profiles),
  0::bigint,
  'anonymous users cannot read private profiles'
);
select is(
  (select count(*) from public.typing_results),
  0::bigint,
  'anonymous users cannot read private results'
);
select is(
  (
    select count(*)
    from public.leaderboard_daily
    where result_id = '10000000-0000-4000-8000-000000000011'
  ),
  1::bigint,
  'anonymous users can read the safe public leaderboard view'
);
select throws_ok(
  $$select * from public.submit_typing_result('{}'::jsonb)$$,
  '42501'
);
select lives_ok(
  $$select * from public.get_keysmash_public_profile('audit-alpha-10000000')$$,
  'anonymous users can read the intentional aggregate profile RPC'
);

reset role;
select * from finish(true);
rollback;
