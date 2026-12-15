-- Run once in Supabase SQL Editor if you set up the database before this fix.

-- ───────────────────────── Table privileges ─────────────────────────
-- Newer Supabase projects don't give the API roles access to new tables automatically.
-- Row-level security above still decides which rows each person can see or change.
grant usage on schema public to anon, authenticated;
grant select on public.ads to anon, authenticated;
grant insert, update, delete on public.ads to authenticated;
grant select, insert, update on public.profiles to authenticated;
grant insert on public.reports to authenticated;
grant select, insert on public.conversations to authenticated;
grant select, insert on public.messages to authenticated;
grant usage, select on all sequences in schema public to authenticated;
