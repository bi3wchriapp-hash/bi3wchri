-- 015 · Pro accounts (shops) and private accounts (17 December 2026)
-- Run once in Supabase: SQL Editor > New query > paste this whole file > Run.
-- Safe to run more than once. The website works before and after it: until it is run, nobody can pick "Pro".
--
-- What it does:
--  1. New table "shops": one shop per member (shop name, logo, cover photo, description, opening hours,
--     city, area, address). A member with an open shop is a "Pro" seller; everyone else is "private".
--     Switching back to private only closes the shop (open = false), so nothing typed is lost.
--  2. Everybody can see open shops. Only the owner can create or change their own shop.
--  3. The green "Verified shop" tick (verified = true) can ONLY be given by you, in the SQL Editor:
--        update public.shops set verified = true where id = '<member id>';
--     Members can't set it (no right on that column, and a guard resets it). If a verified shop changes
--     its name, the tick is removed automatically, so nobody can get verified and then rename to a big brand.
--  4. Shop names follow the same rule as people's names: no "SoukMR", "admin", "support", "officiel"...
--  5. Pro advantages, checked by the database (so nobody gets them by tricking the website):
--     no daily ad limit (only a safety cap of 500 a day against robots; private stays 20),
--     up to 10 photos per ad (private 5), ads stay online 90 days (private 60).

-- ───────────── 1. The table ─────────────
create table if not exists public.shops (
  id         uuid primary key references auth.users (id) on delete cascade,
  name       text not null check (char_length(btrim(name)) between 2 and 60),
  about      text not null default '' check (char_length(about) <= 1000),
  hours      jsonb not null default '{}'::jsonb check (jsonb_typeof(hours) = 'object' and pg_column_size(hours) < 2000),
  city       text not null default 'nkc' check (char_length(city) <= 20),
  sec        text not null default '' check (char_length(sec) <= 40),
  address    text not null default '' check (char_length(address) <= 200),
  logo       text not null default '' check (char_length(logo) <= 120),
  cover      text not null default '' check (char_length(cover) <= 120),
  open       boolean not null default true,
  verified   boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists shops_open_idx on public.shops (open) where open;

alter table public.shops enable row level security;

-- ───────────── 2. Who may read and write ─────────────
drop policy if exists "shops: public read" on public.shops;
create policy "shops: public read" on public.shops
  for select using (open or id = auth.uid());
drop policy if exists "shops: insert own" on public.shops;
create policy "shops: insert own" on public.shops
  for insert to authenticated with check (id = auth.uid());
drop policy if exists "shops: update own" on public.shops;
create policy "shops: update own" on public.shops
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
drop policy if exists "shops: delete own" on public.shops;
create policy "shops: delete own" on public.shops
  for delete to authenticated using (id = auth.uid());

-- Explicit column rights (same style as ads in 014): "verified" is not writable by members.
-- (A column added to shops later must be added to these grants too.)
revoke all on public.shops from anon, authenticated;
grant select (id, name, about, hours, city, sec, address, logo, cover, open, verified, created_at, updated_at)
  on public.shops to anon, authenticated;
grant insert (id, name, about, hours, city, sec, address, logo, cover, open) on public.shops to authenticated;
grant update (name, about, hours, city, sec, address, logo, cover, open) on public.shops to authenticated;
grant delete on public.shops to authenticated;

-- ───────────── 3 + 4. Guard: honest names, own pictures, verified only by you ─────────────
create or replace function public.shops_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then                       -- SQL Editor / system: you may change anything
    new.updated_at := now();
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.id := auth.uid();
    new.verified := false;
    new.created_at := now();
  else
    new.id := old.id;
    new.created_at := old.created_at;
    new.verified := old.verified;
    if new.name is distinct from old.name then new.verified := false; end if;
  end if;
  new.name := btrim(new.name);
  new.updated_at := now();
  if public.name_reserved(new.name) and (tg_op = 'INSERT' or new.name is distinct from old.name) then
    raise exception 'name_reserved' using errcode = '23514';
  end if;
  -- Logo and cover must be pictures from the member's own folder.
  if (new.logo <> '' and (new.logo not like new.id::text || '/%' or new.logo like '%..%'))
     or (new.cover <> '' and (new.cover not like new.id::text || '/%' or new.cover like '%..%')) then
    raise exception 'Invalid photo' using errcode = '22023';
  end if;
  return new;
end $$;
revoke all on function public.shops_guard() from public, anon, authenticated;
drop trigger if exists shops_guard on public.shops;
create trigger shops_guard before insert or update on public.shops
  for each row execute function public.shops_guard();

-- Only accounts with a verified phone can open a shop (same rule as ads, chats... in 014).
drop trigger if exists require_phone on public.shops;
create trigger require_phone before insert on public.shops
  for each row execute function public.require_phone();

-- ───────────── 5. Pro advantages ─────────────
-- The table allowed at most 5 photos; it now allows 10 and the guard below decides per seller (Pro 10, private 5).
alter table public.ads drop constraint if exists ads_photos_check;
alter table public.ads add constraint ads_photos_check check (cardinality(photos) <= 10);
-- Same as before (004), plus: daily limit 500 with an open shop (20 without), photos per ad 10 (5 without),
-- and a new ad of a Pro seller stays online 90 days (60 without).
create or replace function public.ads_guard() returns trigger
language plpgsql set search_path = public as $$
declare p text; pro boolean;
begin
  if public.is_admin_role() then return new; end if;

  pro := exists (select 1 from public.shops s where s.id = auth.uid() and s.open);

  if tg_op = 'INSERT' then
    new.user_id      := auth.uid();
    new.status       := 'active';
    new.report_count := 0;
    new.created_at   := now();
    new.updated_at   := null;
    new.expires_at   := now() + (case when pro then interval '90 days' else interval '60 days' end);
    if (select count(*) from public.ads where user_id = new.user_id and created_at > now() - interval '1 day')
       >= (case when pro then 500 else 20 end) then
      raise exception 'Too many ads today, try again tomorrow' using errcode = 'P0001';
    end if;
  else
    new.user_id      := old.user_id;
    new.created_at   := old.created_at;
    new.report_count := old.report_count;
    new.status       := old.status;
    new.expires_at   := old.expires_at;
    new.updated_at   := now();
  end if;

  if coalesce(cardinality(new.photos), 0) > (case when pro then 10 else 5 end)
     and (tg_op = 'INSERT' or new.photos is distinct from old.photos) then
    raise exception 'Too many photos' using errcode = '22023';
  end if;
  foreach p in array new.photos loop
    if p not like new.user_id::text || '/%' or p like '%..%' or char_length(p) > 120 then
      raise exception 'Invalid photo' using errcode = '22023';
    end if;
  end loop;
  return new;
end $$;
