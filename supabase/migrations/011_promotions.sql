-- SoukMR · paid promotion: featured ads + business banners (December 2026)
-- Run once in Supabase: SQL Editor > New query > paste this whole file > Run.
-- Safe to re-run.
--
-- What it adds:
--  1. Featured ads ("À la une"): ads.promo_until. While it is in the future the ad shows a
--     "Featured" badge and is shown first on the home page and on its category page.
--     Only you (the dashboard) can set it. App users can never make their own ad featured.
--  2. Business banners: table promo_banners. One banner place on the home page and one on each
--     category page. Hidden when there is no banner (the home page then shows "Your business here").
--     Only you can add banners. Everybody can see live ones.
--  3. Prices: table promo_offers. Change a price in Table Editor > promo_offers.
--  4. Requests: table promo_requests. A seller taps "Feature this ad" or a business taps
--     "Advertise", picks an offer, and the request lands here with their verified phone number.
--     You call them, they pay (Bankily, Masrvi, Sedad…), you switch the promotion on.
--  5. Simple helpers for you (dashboard only): promote_ad, stop_promo, add_banner,
--     and the list promo_overview with views and clicks.
--
-- Everyday use (SQL Editor):
--   select * from public.promo_requests where status = 'new' order by created_at;
--   select public.promote_ad('<ad id>', 7);           -- feature an ad for 7 days (adds to the time left)
--   select public.stop_promo('<ad id>');              -- stop featuring it
--   select public.add_banner('home', 'Boutique Nour', 30, 'Tout pour la maison', 'Livraison gratuite à Nouakchott', 'https://wa.me/22220000000', null);
--   update public.promo_requests set status = 'done' where id = <number>;
--   select * from public.promo_overview;

-- ───────────────────────── 1. Featured ads ─────────────────────────
alter table public.ads add column if not exists promo_until timestamptz;
create index if not exists ads_promo_idx on public.ads (promo_until) where promo_until is not null;

-- Owners can't feature their own ad (new ads start without it, edits keep what you set).
create or replace function public.ads_promo_guard() returns trigger
language plpgsql set search_path = public as $$
begin
  if public.is_admin_role() then return new; end if;
  if tg_op = 'INSERT' then new.promo_until := null; else new.promo_until := old.promo_until; end if;
  return new;
end $$;
drop trigger if exists ads_promo_guard on public.ads;
create trigger ads_promo_guard before insert or update on public.ads
  for each row execute function public.ads_promo_guard();

-- ───────────────────────── 2. Banners ─────────────────────────
-- Storage folder for banner pictures. Upload them in Storage > promo (only you can upload).
insert into storage.buckets (id, name, public) values ('promo', 'promo', true) on conflict (id) do nothing;

create table if not exists public.promo_banners (
  id          bigint generated always as identity primary key,
  slot        text not null default 'home'
              check (slot in ('home','all','cars','realestate','phones','electronics','house','fashion','beauty','animals','jobs','services','parts','other')),
  advertiser  text not null check (char_length(advertiser) between 1 and 60),       -- business name, shown small
  title       text not null default '' check (char_length(title) <= 80),             -- big line (text banner) / picture description
  body        text not null default '' check (char_length(body) <= 160),             -- small line (text banner)
  image       text check (image is null or image ~ '^[A-Za-z0-9._/-]{1,120}$'),     -- file name in Storage > promo (optional)
  link        text check (link is null or (char_length(link) <= 300 and link ~ '^(https://[^[:space:]<>"]{3,}|tel:\+?[0-9]{6,15})$')),
  button      text not null default '' check (char_length(button) <= 30),
  starts_at   timestamptz not null default now(),
  ends_at     timestamptz not null,
  views       integer not null default 0,
  clicks      integer not null default 0,
  created_at  timestamptz not null default now(),
  check (ends_at > starts_at),
  check (image is not null or char_length(title) > 0)
);
alter table public.promo_banners enable row level security;
drop policy if exists "banners: live ones are public" on public.promo_banners;
create policy "banners: live ones are public" on public.promo_banners
  for select using (starts_at <= now() and ends_at > now());
revoke all on public.promo_banners from anon, authenticated;
grant select (id, slot, advertiser, title, body, image, link, button, ends_at) on public.promo_banners to anon, authenticated;

-- Counts views and clicks (only for live banners). Anyone may call it; it can only add 1.
create or replace function public.promo_hit(banner bigint, kind text) returns void
language sql security definer set search_path = public as $$
  update public.promo_banners
     set views  = views  + (kind = 'view')::int,
         clicks = clicks + (kind = 'click')::int
   where id = banner and starts_at <= now() and ends_at > now() and kind in ('view','click');
$$;
revoke execute on function public.promo_hit(bigint, text) from public;
grant  execute on function public.promo_hit(bigint, text) to anon, authenticated;

-- ───────────────────────── 3. Prices ─────────────────────────
create table if not exists public.promo_offers (
  key     text primary key check (key ~ '^[a-z0-9_]{1,30}$'),
  kind    text not null check (kind in ('ad','banner')),
  days    integer not null check (days between 1 and 366),
  price   integer not null check (price >= 0),                 -- in MRU (new ouguiya)
  slot    text not null default '' check (slot in ('','home','category')),
  sort    integer not null default 0,
  active  boolean not null default true,
  free_until timestamptz                                     -- free until this date (launch offer); the price applies after
);
alter table public.promo_offers add column if not exists free_until timestamptz;
alter table public.promo_offers enable row level security;
drop policy if exists "offers: public" on public.promo_offers;
create policy "offers: public" on public.promo_offers for select using (active);
revoke all on public.promo_offers from anon, authenticated;
grant select on public.promo_offers to anon, authenticated;

-- Prices (MRU). Free for the launch month: until 15 January 2027 the app shows the price crossed out
-- and "Free until 15 January"; after that the price applies by itself.
-- Change them any time in Table Editor > promo_offers (empty free_until = paid now).
insert into public.promo_offers (key, kind, days, price, slot, sort, free_until) values
  ('ad3',   'ad',     3,  100, '',         1, '2027-01-15 00:00+00'),
  ('ad7',   'ad',     7,  200, '',         2, '2027-01-15 00:00+00'),
  ('ad30',  'ad',     30, 600, '',         3, '2027-01-15 00:00+00'),
  ('cat30', 'banner', 30, 3000, 'category', 4, '2027-01-15 00:00+00'),
  ('home30','banner', 30, 6000, 'home',     5, '2027-01-15 00:00+00')
on conflict (key) do nothing;

-- ───────────────────────── 4. Requests ─────────────────────────
create table if not exists public.promo_requests (
  id          bigint generated always as identity primary key,
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind        text not null check (kind in ('ad','banner')),
  ad_id       uuid references public.ads(id) on delete set null,
  ad_title    text not null default '',
  offer       text not null default '' check (char_length(offer) <= 30),
  business    text not null default '' check (char_length(business) <= 60),
  note        text not null default '' check (char_length(note) <= 500),
  name        text not null default '',
  phone       text not null default '',          -- the verified sign-in number, filled in by the database
  status      text not null default 'new' check (status in ('new','done','refused')),
  created_at  timestamptz not null default now()
);
create index if not exists promo_requests_user_idx on public.promo_requests (user_id, created_at desc);
alter table public.promo_requests enable row level security;
drop policy if exists "requests: insert own" on public.promo_requests;
create policy "requests: insert own" on public.promo_requests
  for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "requests: read own" on public.promo_requests;
create policy "requests: read own" on public.promo_requests
  for select to authenticated using (user_id = auth.uid());
revoke all on public.promo_requests from anon, authenticated;
grant select, insert on public.promo_requests to authenticated;

-- Fills in who asked (name + verified phone), checks the ad is theirs, limits spam.
create or replace function public.promo_request_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.is_admin_role() and auth.uid() is null then return new; end if;
  new.user_id    := auth.uid();
  new.status     := 'new';
  new.created_at := now();
  new.name       := coalesce((select name from public.profiles where id = auth.uid()), '');
  new.phone      := coalesce((select phone from auth.users where id = auth.uid()), '');
  if new.kind = 'ad' then
    select a.title into new.ad_title from public.ads a where a.id = new.ad_id and a.user_id = auth.uid();
    if not found then raise exception 'Not your ad' using errcode = '42501'; end if;
  else
    new.ad_id := null; new.ad_title := '';
    if char_length(trim(new.business)) = 0 then raise exception 'Business name needed' using errcode = '23514'; end if;
  end if;
  if new.offer <> '' and not exists (select 1 from public.promo_offers o where o.key = new.offer and o.kind = new.kind) then
    raise exception 'Unknown offer' using errcode = '23514';
  end if;
  if (select count(*) from public.promo_requests where user_id = auth.uid() and created_at > now() - interval '1 day') >= 5 then
    raise exception 'Too many requests today' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists promo_request_guard on public.promo_requests;
create trigger promo_request_guard before insert on public.promo_requests
  for each row execute function public.promo_request_guard();
revoke execute on function public.promo_request_guard() from public, anon, authenticated;
revoke execute on function public.ads_promo_guard()     from public, anon, authenticated;

-- ───────────────────────── 5. Helpers for you (dashboard only) ─────────────────────────
-- Feature an ad for some days. If it is already featured, the days are added to the time left.
-- The ad also stays online at least until the end of the promotion.
create or replace function public.promote_ad(ad uuid, days integer) returns text
language plpgsql set search_path = public as $$
declare u timestamptz; t text;
begin
  if not public.is_admin_role() then raise exception 'Dashboard only' using errcode = '42501'; end if;
  if days is null or days < 1 or days > 366 then raise exception 'days must be 1 to 366'; end if;
  update public.ads
     set promo_until = greatest(coalesce(promo_until, now()), now()) + make_interval(days => days),
         expires_at  = greatest(expires_at, greatest(coalesce(promo_until, now()), now()) + make_interval(days => days) + interval '1 day'),
         status      = 'active'
   where id = ad
   returning promo_until, title into u, t;
  if u is null then raise exception 'No ad with this id'; end if;
  update public.promo_requests set status = 'done' where ad_id = ad and status = 'new';
  return t || ' · featured until ' || to_char(u at time zone 'UTC', 'DD Mon YYYY HH24:MI') || ' UTC';
end $$;

create or replace function public.stop_promo(ad uuid) returns text
language plpgsql set search_path = public as $$
begin
  if not public.is_admin_role() then raise exception 'Dashboard only' using errcode = '42501'; end if;
  update public.ads set promo_until = null where id = ad;
  return 'stopped';
end $$;

-- Add a banner. slot: 'home', 'all' (every page) or a category key such as 'cars'.
-- image: file name you uploaded in Storage > promo, or null for a text-only banner.
create or replace function public.add_banner(slot text, advertiser text, days integer, title text default '',
  body text default '', link text default null, image text default null, button text default '') returns bigint
language plpgsql set search_path = public as $$
declare i bigint;
begin
  if not public.is_admin_role() then raise exception 'Dashboard only' using errcode = '42501'; end if;
  insert into public.promo_banners (slot, advertiser, title, body, link, image, button, ends_at)
  values (slot, advertiser, coalesce(title, ''), coalesce(body, ''), nullif(link, ''), nullif(image, ''), coalesce(button, ''), now() + make_interval(days => days))
  returning id into i;
  return i;
end $$;
revoke execute on function public.promote_ad(uuid, integer) from public, anon, authenticated;
revoke execute on function public.stop_promo(uuid)          from public, anon, authenticated;
revoke execute on function public.add_banner(text, text, integer, text, text, text, text, text) from public, anon, authenticated;

-- Everything running now, with views and clicks.
create or replace view public.promo_overview with (security_invoker = true) as
  select 'featured ad' as what, a.title as name, a.seller_name || coalesce(nullif(' +' || a.cc || ' ' || a.phone, ' +' || a.cc || ' '), '') as who,
         a.promo_until as until, null::int as views, null::int as clicks, a.id::text as ref
    from public.ads a where a.promo_until > now()
  union all
  select 'banner · ' || b.slot, coalesce(nullif(b.title, ''), b.image), b.advertiser,
         b.ends_at, b.views, b.clicks, b.id::text
    from public.promo_banners b where b.ends_at > now()
  order by until;
revoke all on public.promo_overview from anon, authenticated;
