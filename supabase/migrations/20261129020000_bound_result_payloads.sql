alter table public.typing_results
  add constraint typing_results_payload_size_check
  check (pg_column_size(payload) <= 1000000);
