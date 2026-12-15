-- Bi3 w Chri · database schema for Supabase
-- Run once in the Supabase dashboard: SQL Editor > New query > paste this file > Run.
-- Safe to re-run: it uses "if not exists" / "or replace" where Postgres allows it.

-- ───────────────────────── Profiles ─────────────────────────
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 40),
  cc          text not null default '222' check (cc in ('222','221','212','213','216','33','49','34','1')),
  phone       text not null default '' check (phone ~ '^[0-9]{0,12}$'),
  city        text not null default 'nkc',
  sec         text not null default '',
  lang        text not null default 'ar' check (lang in ('ar','fr','en','de','es','ff','wo')),
  created_at  timestamptz not null default now()
);
alter table public.profiles enable row level security;

drop policy if exists "profiles: read own" on public.profiles;
create policy "profiles: read own" on public.profiles
  for select using (id = auth.uid());
drop policy if exists "profiles: insert own" on public.profiles;
create policy "profiles: insert own" on public.profiles
  for insert with check (id = auth.uid());
drop policy if exists "profiles: update own" on public.profiles;
create policy "profiles: update own" on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid());

-- ───────────────────────── Ads ─────────────────────────
create table if not exists public.ads (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title        text not null check (char_length(title) between 4 and 80),
  cat          text not null check (cat in ('cars','realestate','phones','electronics','house','fashion','beauty','animals','jobs','services','parts','other')),
  city         text not null,
  sec          text not null default '',
  price        bigint check (price is null or price >= 0),
  neg          boolean not null default false,
  descr        text not null default '' check (char_length(descr) <= 1500),
  extra        jsonb not null default '{}'::jsonb,
  photos       text[] not null default '{}' check (cardinality(photos) <= 5),
  seller_name  text not null check (char_length(seller_name) between 1 and 40),
  cc           text not null default '222',
  phone        text not null default '' check (phone ~ '^[0-9]{0,12}$'),  -- empty = "contact by message only"
  status       text not null default 'active' check (status in ('active','hidden')),
  report_count int  not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz,
  expires_at   timestamptz not null default now() + interval '60 days'
);
create index if not exists ads_created_idx on public.ads (created_at desc);
create index if not exists ads_user_idx on public.ads (user_id);
alter table public.ads enable row level security;

drop policy if exists "ads: public read" on public.ads;
create policy "ads: public read" on public.ads
  for select using ((status = 'active' and expires_at > now()) or user_id = auth.uid());
drop policy if exists "ads: insert own" on public.ads;
create policy "ads: insert own" on public.ads
  for insert to authenticated with check (user_id = auth.uid() and status = 'active');
drop policy if exists "ads: update own" on public.ads;
create policy "ads: update own" on public.ads
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "ads: delete own" on public.ads;
create policy "ads: delete own" on public.ads
  for delete to authenticated using (user_id = auth.uid());

-- Owners may not un-hide an ad that moderation hid, nor touch counters or dates.
-- Runs as the caller (not security definer), so moderation code running as postgres can still change these.
create or replace function public.ads_guard() returns trigger
language plpgsql set search_path = public as $$
begin
  if current_user in ('postgres','service_role','supabase_admin') then return new; end if;
  new.user_id      := old.user_id;
  new.created_at   := old.created_at;
  new.report_count := old.report_count;
  new.status       := old.status;
  new.expires_at   := old.expires_at;
  new.updated_at   := now();
  return new;
end $$;
drop trigger if exists ads_guard on public.ads;
create trigger ads_guard before update on public.ads
  for each row execute function public.ads_guard();

-- ───────────────────────── Reports ─────────────────────────
create table if not exists public.reports (
  id          bigint generated always as identity primary key,
  ad_id       uuid not null references public.ads(id) on delete cascade,
  reporter_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  reason      text not null check (reason in ('scam','sold','cat','bad','other')),
  note        text not null default '' check (char_length(note) <= 500),
  created_at  timestamptz not null default now(),
  unique (ad_id, reporter_id)
);
alter table public.reports enable row level security;
drop policy if exists "reports: insert own" on public.reports;
create policy "reports: insert own" on public.reports
  for insert to authenticated with check (reporter_id = auth.uid());
-- No select policy: only you, in the dashboard, can read reports.

-- Three different people reporting the same ad hides it until you review it.
create or replace function public.on_report() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.ads
     set report_count = (select count(*) from public.reports where ad_id = new.ad_id),
         status = case when (select count(*) from public.reports where ad_id = new.ad_id) >= 3 then 'hidden' else status end
   where id = new.ad_id;
  return new;
end $$;
drop trigger if exists on_report on public.reports;
create trigger on_report after insert on public.reports
  for each row execute function public.on_report();

-- ───────────────────────── Chat ─────────────────────────
create table if not exists public.conversations (
  id          uuid primary key default gen_random_uuid(),
  ad_id       uuid references public.ads(id) on delete set null,
  ad_title    text not null default '',
  buyer_id    uuid not null references auth.users(id) on delete cascade,
  seller_id   uuid not null references auth.users(id) on delete cascade,
  buyer_name  text not null default '',
  seller_name text not null default '',
  created_at  timestamptz not null default now(),
  unique (ad_id, buyer_id),
  check (buyer_id <> seller_id)
);
alter table public.conversations enable row level security;
drop policy if exists "conv: participants read" on public.conversations;
create policy "conv: participants read" on public.conversations
  for select using (auth.uid() in (buyer_id, seller_id));
drop policy if exists "conv: buyer creates" on public.conversations;
create policy "conv: buyer creates" on public.conversations
  for insert to authenticated with check (
    buyer_id = auth.uid()
    and exists (select 1 from public.ads a where a.id = ad_id and a.user_id = seller_id)
  );

create table if not exists public.messages (
  id              bigint generated always as identity primary key,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  sender_name     text not null default '',
  body            text not null check (char_length(body) between 1 and 1000),
  created_at      timestamptz not null default now()
);
create index if not exists messages_conv_idx on public.messages (conversation_id, created_at);
alter table public.messages enable row level security;
drop policy if exists "msg: participants read" on public.messages;
create policy "msg: participants read" on public.messages
  for select using (exists (select 1 from public.conversations c
                            where c.id = conversation_id and auth.uid() in (c.buyer_id, c.seller_id)));
drop policy if exists "msg: participants send" on public.messages;
create policy "msg: participants send" on public.messages
  for insert to authenticated with check (
    sender_id = auth.uid()
    and exists (select 1 from public.conversations c
                where c.id = conversation_id and auth.uid() in (c.buyer_id, c.seller_id))
  );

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

-- Live updates for new ads and new messages
do $$ begin
  begin alter publication supabase_realtime add table public.ads; exception when others then null; end;
  begin alter publication supabase_realtime add table public.messages; exception when others then null; end;
  begin alter publication supabase_realtime add table public.conversations; exception when others then null; end;
end $$;

-- ───────────────────────── Photos (Storage) ─────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('ad-photos', 'ad-photos', true, 1048576, array['image/jpeg','image/webp','image/png'])
on conflict (id) do nothing;

-- Anyone can view photos; a signed-in user can only write inside their own folder: <user id>/...
drop policy if exists "photos: owner upload" on storage.objects;
create policy "photos: owner upload" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'ad-photos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "photos: owner delete" on storage.objects;
create policy "photos: owner delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'ad-photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- ───────────────────────── Delete my account ─────────────────────────
-- Removes the user; their profile, ads, reports and chats go with it (on delete cascade).
-- The app deletes the user's photos from Storage first.
create or replace function public.delete_me() returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.delete_me() from public, anon;
grant execute on function public.delete_me() to authenticated;

-- See migrations/010_blocks.sql for blocking users (table public.blocks, function blocked_with, stricter chat policies).
