revoke select on table public.leaderboard_entries from anon, authenticated;

grant select (
  result_id,
  display_name,
  mode_seconds,
  wpm,
  raw_wpm,
  accuracy,
  consistency,
  completed_at,
  created_at
) on table public.leaderboard_entries to anon, authenticated;
