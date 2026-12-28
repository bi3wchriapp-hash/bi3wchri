-- 019 · Reserved / Sold, renewing ads before they expire, and numbers for the seller.
-- Run once in Supabase: SQL Editor > New query > paste this whole file > Run.
-- Safe to run more than once. Safe to run before or after the matching website update.
-- Needs 013 (price offers), 014, 015 (shops) and 017 (e-mail), which are already in place.
--
-- What it does:
--  1. A seller can mark an ad Reserved or Sold, and put it back on sale. Sold ads leave the lists,
--     no longer give out the phone number and take no new price offers.
--  2. An ad stays online 60 days (90 for an open shop), as before. New: in the last 7 days, or after it
--     expired, the seller can renew it for the same time again. Nothing is deleted when an ad expires.
--  3. A member who has e-mails switched on gets one e-mail when ads of theirs expire within 7 days.
--  4. Views are counted: one person counts once per day per ad, the seller's own visits don't count.
--     Only the seller can see the views, chats and offers of their ads.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- ───────────── 1. Reserved / Sold ─────────────
alter table public.ads add column if not exists sale text not null default 'on';
alter table public.ads add column if not exists sold_at timestamptz;
alter table public.ads drop constraint if exists ads_sale_check;
alter table public.ads add constraint ads_sale_check check (sale in ('on', 'reserved', 'sold'));
grant select (sale, sold_at) on public.ads to anon, authenticated;

-- These two columns change only through ad_set_sale() below.
create or replace function public.ads_sale_guard() returns trigger
language plpgsql set search_path = public as $$
begin
  if public.is_admin_role() then return new; end if;
  if tg_op = 'INSERT' then new.sale := 'on'; new.sold_at := null;
  else new.sale := old.sale; new.sold_at := old.sold_at; end if;
  return new;
end $$;
revoke all on function public.ads_sale_guard() from public, anon, authenticated;
drop trigger if exists ads_sale_guard on public.ads;
create trigger ads_sale_guard before insert or update on public.ads
  for each row execute function public.ads_sale_guard();

-- Mark my ad: 'on' (for sale), 'reserved' or 'sold'.
create or replace function public.ad_set_sale(ad uuid, state text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if state is null or state not in ('on', 'reserved', 'sold') then raise exception 'bad state' using errcode = '22023'; end if;
  update public.ads a
     set sale = state,
         sold_at = case when state <> 'sold' then null when a.sale = 'sold' then a.sold_at else now() end
   where a.id = ad and a.user_id = auth.uid();
  if not found then raise exception 'ad not found' using errcode = 'P0002'; end if;
end $$;
revoke all on function public.ad_set_sale(uuid, text) from public, anon;
grant execute on function public.ad_set_sale(uuid, text) to authenticated;

-- A sold ad takes no new offers, and an offer on it can no longer be accepted.
create or replace function public.offer_sold_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (tg_op = 'INSERT' or (new.status = 'accepted' and old.status is distinct from 'accepted'))
     and exists (select 1 from public.conversations c join public.ads a on a.id = c.ad_id
                  where c.id = new.conversation_id and a.sale = 'sold') then
    raise exception 'offer_ad_gone' using errcode = '22023';
  end if;
  return new;
end $$;
revoke all on function public.offer_sold_guard() from public, anon, authenticated;
drop trigger if exists offer_sold_guard on public.price_offers;
create trigger offer_sold_guard before insert or update on public.price_offers
  for each row execute function public.offer_sold_guard();

-- Same as in 014, plus: no phone number for a sold ad.
create or replace function public.ad_phone(ad uuid) returns table (cc text, phone text)
language plpgsql security definer set search_path = public as $$
declare a public.ads;
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select * into a from public.ads x where x.id = ad;
  if not found or coalesce(a.phone, '') = '' then return; end if;
  if a.user_id <> auth.uid() then
    if a.status <> 'active' or a.expires_at <= now() or a.sale = 'sold' then return; end if;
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

-- ───────────── 2. Renewing ─────────────
-- Renew one of my ads, or (without an ad) all of mine that are due. Due = expired, or 7 days or less left.
-- Sold ads and ads hidden by SoukMR are left alone. Answers how many ads were renewed.
create or replace function public.ad_renew(ad uuid default null) returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer; days integer;
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  days := case when exists (select 1 from public.shops s where s.id = auth.uid() and s.open) then 90 else 60 end;
  update public.ads a
     set expires_at = now() + make_interval(days => days)
   where a.user_id = auth.uid() and (ad is null or a.id = ad)
     and a.status = 'active' and a.sale <> 'sold' and a.expires_at <= now() + interval '7 days';
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.ad_renew(uuid) from public, anon;
grant execute on function public.ad_renew(uuid) to authenticated;

-- ───────────── 3. E-mail before ads expire ─────────────
alter table private.email_log drop constraint if exists email_log_kind_check;
alter table private.email_log add constraint email_log_kind_check check (kind in ('code', 'msg', 'exp'));

-- Which expiry dates were already announced (a renewed ad has a new date, so it is announced again next time).
create table if not exists private.ad_exp_notice (
  ad_id      uuid not null references public.ads(id) on delete cascade,
  expires_at timestamptz not null,
  log_id     bigint not null references private.email_log(id) on delete cascade,
  primary key (ad_id, expires_at)
);
create index if not exists ad_exp_notice_log_idx on private.ad_exp_notice (log_id);
alter table private.ad_exp_notice enable row level security;
revoke all on private.ad_exp_notice from public, anon, authenticated;
create index if not exists ads_expires_idx on public.ads (expires_at);

-- For the Worker only (needs its key): one line per member, already counted as sent.
create or replace function public.ad_expiry_due(k text, max_rows integer default 20)
returns table (log_id bigint, to_email text, lang text, unsub uuid, n integer, titles text[], first_at timestamptz)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare room integer; r record; lid bigint;
begin
  if not private.key_ok(k) then raise exception 'email_key' using errcode = '42501'; end if;
  if not pg_try_advisory_xact_lock(hashtext('soukmr_expiry_due')) then return; end if;
  -- Tidy-up: forget who was counted on earlier days (see part 4).
  delete from private.ad_viewers v where v.day < current_date - 1;
  room := least(greatest(coalesce(max_rows, 20), 0), 20,
                (select c.daily_cap from private.email_cfg c) - private.sent_24h());
  if room <= 0 then return; end if;
  for r in
    select a.user_id as uid, e.email as addr, e.unsub as tok, count(*)::integer as cnt,
           (array_agg(a.title order by a.expires_at, a.id))[1:5] as ts, min(a.expires_at) as mn,
           array_agg(a.id) as ids
      from public.ads a
      join private.user_emails e on e.user_id = a.user_id and e.email is not null and e.notify
     where a.status = 'active' and a.sale <> 'sold'
       and a.expires_at > now() and a.expires_at <= now() + interval '7 days'
       and not exists (select 1 from private.ad_exp_notice x where x.ad_id = a.id and x.expires_at = a.expires_at)
       -- at most one of these a day per member
       and not exists (select 1 from private.email_log l where l.user_id = a.user_id and l.kind = 'exp'
                          and l.sent_at > now() - interval '24 hours')
     group by a.user_id, e.email, e.unsub
     order by min(a.expires_at)
     limit room
  loop
    insert into private.email_log (user_id, kind, to_email) values (r.uid, 'exp', r.addr) returning id into lid;
    insert into private.ad_exp_notice (ad_id, expires_at, log_id)
      select a.id, a.expires_at, lid from public.ads a where a.id = any(r.ids) on conflict do nothing;
    log_id := lid; to_email := r.addr; unsub := r.tok; n := r.cnt; titles := r.ts; first_at := r.mn;
    lang := coalesce((select p.lang from public.profiles p where p.id = r.uid), 'ar');
    return next;
  end loop;
end $$;

-- The e-mail service was busy: forget these so that they are tried again.
create or replace function public.ad_expiry_unlog(k text, ids bigint[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.key_ok(k) then raise exception 'email_key' using errcode = '42501'; end if;
  delete from private.email_log where id = any(ids) and kind = 'exp';
end $$;
revoke all on function public.ad_expiry_due(text, integer)    from public, authenticated;
revoke all on function public.ad_expiry_unlog(text, bigint[]) from public, authenticated;
-- The Worker calls with the website's public key; without the secret key these refuse.
grant execute on function public.ad_expiry_due(text, integer)    to anon;
grant execute on function public.ad_expiry_unlog(text, bigint[]) to anon;

-- ───────────── 4. Numbers for the seller ─────────────
create table if not exists private.ad_view_days (
  ad_id uuid not null references public.ads(id) on delete cascade,
  day   date not null default current_date,
  n     integer not null default 0,
  primary key (ad_id, day)
);
-- Who was already counted today: a scrambled code, never a name. Deleted after a day or two.
create table if not exists private.ad_viewers (
  ad_id uuid not null references public.ads(id) on delete cascade,
  day   date not null default current_date,
  who   text not null,
  primary key (ad_id, day, who)
);
create index if not exists ad_viewers_day_idx on private.ad_viewers (day);
alter table private.ad_view_days enable row level security;
alter table private.ad_viewers   enable row level security;
revoke all on private.ad_view_days, private.ad_viewers from public, anon, authenticated;

-- Someone opened an ad. "who" is a random number kept in the visitor's browser.
create or replace function public.ad_view(ad uuid, who text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); owner uuid; w text;
begin
  if me is null and char_length(coalesce(who, '')) not between 8 and 64 then return; end if;
  select a.user_id into owner from public.ads a
   where a.id = ad and a.status = 'active' and a.expires_at > now() and a.sale <> 'sold';
  if owner is null or owner = me then return; end if;
  -- No ad really gets 5000 different visitors a day here: beyond that it is a robot.
  if coalesce((select d.n from private.ad_view_days d where d.ad_id = ad and d.day = current_date), 0) >= 5000 then return; end if;
  w := md5(coalesce(me::text, who));
  insert into private.ad_viewers (ad_id, who) values (ad, w) on conflict do nothing;
  if not found then return; end if;
  insert into private.ad_view_days (ad_id, n) values (ad, 1)
    on conflict (ad_id, day) do update set n = private.ad_view_days.n + 1;
  if random() < 0.01 then delete from private.ad_viewers v where v.day < current_date - 1; end if;
end $$;
revoke all on function public.ad_view(uuid, text) from public;
grant execute on function public.ad_view(uuid, text) to anon, authenticated;

-- My ads' numbers: views (all, and the last 7 days), people who wrote to me, price offers I received.
create or replace function public.my_ad_stats()
returns table (ad_id uuid, views bigint, week bigint, chats bigint, offers bigint)
language sql stable security definer set search_path = '' as $$
  select a.id,
         coalesce((select sum(d.n) from private.ad_view_days d where d.ad_id = a.id), 0)::bigint,
         coalesce((select sum(d.n) from private.ad_view_days d where d.ad_id = a.id and d.day > current_date - 7), 0)::bigint,
         (select count(*) from public.conversations c where c.ad_id = a.id and c.seller_id = a.user_id
             and exists (select 1 from public.messages m where m.conversation_id = c.id and m.sender_id = c.buyer_id)),
         (select count(*) from public.price_offers o join public.conversations c on c.id = o.conversation_id
           where c.ad_id = a.id and o.to_id = a.user_id)
    from public.ads a
   where a.user_id = auth.uid();
$$;
revoke all on function public.my_ad_stats() from public, anon;
grant execute on function public.my_ad_stats() to authenticated;
create index if not exists conversations_ad_idx on public.conversations (ad_id);

select 'ok' as done;
