-- 014 · Security review (15 December 2026)
-- Run once in Supabase: SQL Editor > New query > paste this whole file > Run.
-- Safe to run more than once. Run it only AFTER the matching website update is live
-- (the site must already ask for ads without the phone column, see src/backend/supabase.js).
--
-- What it does, most important first:
--  1. Phone numbers on ads are no longer readable by anyone on the internet. A signed-in member gets a
--     seller's number through public.ad_phone(ad), at most 100 different ads a day, so bots can't collect them.
--  2. An ad or a profile can only show YOUR OWN verified phone number (no more posting someone else's number).
--  3. Only accounts with a verified phone can post ads, chat, like, rate, report or ask for promotion
--     (an account made any other way, for example by e-mail, can't do anything).
--  4. Names can't pretend to be SoukMR staff ("SoukMR", "admin", "support", "officiel"...).
--  5. Names shown in chats and price offers always come from the person's profile.
--  6. Tidy-up: signed-out visitors and members lose table rights they never needed (TRUNCATE, TRIGGER, REFERENCES).

-- ───────────── 6. Rights nobody needs ─────────────
revoke truncate, trigger, references on all tables in schema public from anon, authenticated;
revoke all on public.price_offers from anon;
revoke all on public.ratings, public.ad_likes, public.reports, public.promo_requests,
              public.conversations, public.messages, public.profiles from anon;

-- ───────────── 3. Verified phone needed to act ─────────────
-- True for a signed-in account whose phone number was confirmed by SMS code.
-- With nobody signed in (SQL Editor, the system itself) it answers true so admin work still runs.
create or replace function public.phone_ok() returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is null
      or exists (select 1 from auth.users u where u.id = auth.uid() and u.phone_confirmed_at is not null
                 and coalesce(u.phone, '') <> '');
$$;
revoke all on function public.phone_ok() from public, anon;
grant execute on function public.phone_ok() to authenticated;

create or replace function public.require_phone() returns trigger
language plpgsql set search_path = public as $$
begin
  if not public.phone_ok() then
    raise exception 'phone_not_verified' using errcode = '42501';
  end if;
  return new;
end $$;
revoke all on function public.require_phone() from public, anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array['ads','conversations','messages','ad_likes','ratings','reports','promo_requests','price_offers'] loop
    if to_regclass('public.' || t) is not null then
      execute format('drop trigger if exists require_phone on public.%I', t);
      execute format('create trigger require_phone before insert on public.%I for each row execute function public.require_phone()', t);
    end if;
  end loop;
end $$;

-- ───────────── 4. No pretending to be SoukMR ─────────────
create or replace function public.name_reserved(n text) returns boolean
language sql immutable set search_path = public as $$
  -- Spaces, dots, dashes and similar are removed first, so "Souk-MR", "S o u k m r" and "admin." are caught too.
  select lower(regexp_replace(coalesce(n, ''), '[[:space:][:punct:]_•·‐-―]+', '', 'g')) ~
         '(soukmr|admin|support|moderat|officiel|official|staff|رسمي|الادارة|الإدارة|الدعم|مشرف)';
$$;

-- ───────────── 2 + 4. Own number only, honest names ─────────────
create or replace function public.ads_identity_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if;   -- SQL Editor / system
  if public.name_reserved(new.seller_name)
     and (tg_op = 'INSERT' or new.seller_name is distinct from old.seller_name) then
    raise exception 'name_reserved' using errcode = '23514';
  end if;
  if coalesce(new.phone, '') <> ''
     and (tg_op = 'INSERT' or new.phone is distinct from old.phone or new.cc is distinct from old.cc)
     and (new.cc || new.phone) is distinct from (select u.phone from auth.users u where u.id = auth.uid()) then
    raise exception 'phone_not_yours' using errcode = '42501';
  end if;
  return new;
end $$;
revoke all on function public.ads_identity_guard() from public, anon, authenticated;
drop trigger if exists ads_identity_guard on public.ads;
create trigger ads_identity_guard before insert or update on public.ads
  for each row execute function public.ads_identity_guard();

create or replace function public.profiles_identity_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if;
  if public.name_reserved(new.name)
     and (tg_op = 'INSERT' or new.name is distinct from old.name) then
    raise exception 'name_reserved' using errcode = '23514';
  end if;
  if coalesce(new.phone, '') <> ''
     and (tg_op = 'INSERT' or new.phone is distinct from old.phone or new.cc is distinct from old.cc)
     and (new.cc || new.phone) is distinct from (select u.phone from auth.users u where u.id = auth.uid()) then
    raise exception 'phone_not_yours' using errcode = '42501';
  end if;
  return new;
end $$;
revoke all on function public.profiles_identity_guard() from public, anon, authenticated;
drop trigger if exists profiles_identity_guard on public.profiles;
create trigger profiles_identity_guard before insert or update on public.profiles
  for each row execute function public.profiles_identity_guard();

-- ───────────── 5. Chat and offer names come from the profile ─────────────
-- The price-offer functions accepted a free "my_name"; these make the name always the real one.
create or replace function public.msg_name_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if;
  new.sender_name := left(coalesce((select p.name from public.profiles p where p.id = auth.uid()), ''), 40);
  return new;
end $$;
revoke all on function public.msg_name_guard() from public, anon, authenticated;
drop trigger if exists msg_name_guard on public.messages;
create trigger msg_name_guard before insert on public.messages
  for each row execute function public.msg_name_guard();

create or replace function public.conv_name_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if;
  new.buyer_name := left(coalesce((select p.name from public.profiles p where p.id = new.buyer_id), ''), 40);
  select left(coalesce(a.seller_name, ''), 40), left(coalesce(a.title, ''), 80)
    into new.seller_name, new.ad_title from public.ads a where a.id = new.ad_id;
  return new;
end $$;
revoke all on function public.conv_name_guard() from public, anon, authenticated;
drop trigger if exists conv_name_guard on public.conversations;
create trigger conv_name_guard before insert on public.conversations
  for each row execute function public.conv_name_guard();

-- ───────────── 1. Phone numbers only for signed-in members, with a daily limit ─────────────
alter table public.ads add column if not exists has_phone boolean generated always as (coalesce(phone, '') <> '') stored;

-- Everything on an ad stays public EXCEPT the phone column.
-- (A column added to ads later must be added to these two grants too.)
revoke select on public.ads from anon, authenticated;
grant select (id, user_id, title, cat, city, sec, price, neg, descr, extra, photos, seller_name, cc, status,
              report_count, created_at, updated_at, expires_at, like_count, promo_until, has_phone)
  on public.ads to anon, authenticated;

-- Live push of ads sent whole rows (phone included) to anyone listening, so ads leave it.
-- The website now refreshes the list every minute instead. (Chats keep their live push.)
do $$
begin
  if exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'ads') then
    execute 'alter publication supabase_realtime drop table public.ads';
  end if;
end $$;

create table if not exists public.phone_views (
  user_id uuid not null references auth.users(id) on delete cascade,
  ad_id   uuid not null references public.ads(id) on delete cascade,
  day     date not null default current_date,
  primary key (user_id, ad_id, day)
);
alter table public.phone_views enable row level security;   -- no policies: nobody reads it through the API
revoke all on public.phone_views from anon, authenticated;

-- The seller's number for one ad, for a signed-in member with a verified phone.
-- Seeing the same ad again the same day is free; at most 100 different ads a day.
create or replace function public.ad_phone(ad uuid) returns table (cc text, phone text)
language plpgsql security definer set search_path = public as $$
declare a public.ads;
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select * into a from public.ads x where x.id = ad;
  if not found or coalesce(a.phone, '') = '' then return; end if;
  if a.user_id <> auth.uid() then
    if a.status <> 'active' or a.expires_at <= now() then return; end if;
    if not public.phone_ok() then raise exception 'phone_not_verified' using errcode = '42501'; end if;
    if not exists (select 1 from public.phone_views v where v.user_id = auth.uid() and v.ad_id = ad and v.day = current_date) then
      if (select count(*) from public.phone_views v where v.user_id = auth.uid() and v.day = current_date) >= 100 then
        raise exception 'phone_limit' using errcode = 'P0001';
      end if;
      insert into public.phone_views (user_id, ad_id) values (auth.uid(), ad) on conflict do nothing;
    end if;
  end if;
  return query select a.cc, a.phone;
end $$;
revoke all on function public.ad_phone(uuid) from public, anon;
grant execute on function public.ad_phone(uuid) to authenticated;

-- Old rows are not needed after a few days.
delete from public.phone_views where day < current_date - 7;

-- Clean-up of the security test (a test chat between the two test accounts, its ad was already deleted).
delete from public.conversations where id = '925d452f-f84d-4984-83fa-e3a5651896a5' and ad_id is null;
