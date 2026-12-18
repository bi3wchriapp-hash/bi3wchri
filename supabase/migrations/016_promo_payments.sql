-- SoukMR · paying for a promotion inside the app + one-tap approval (December 2026)
-- Run once in Supabase: SQL Editor > New query > paste this whole file > Run. Safe to re-run.
-- Needs 011_promotions.sql (already run on the live site).
--
-- How it works:
--  1. A business picks a promotion. For a paid offer the app shows SoukMR's Bankily / Masrvi / Sedad
--     numbers, the exact amount and an order code (SMR-1001…).
--  2. They pay from their own wallet app and type the transaction number from their confirmation SMS.
--  3. The SoukMR admin sees it in the app (Account > SoukMR admin), checks the money arrived in their own
--     wallet, and taps Approve: the featured ad or the banner starts at once. Or taps Refuse with a reason,
--     which the business sees.
--  Free offers (launch month) skip steps 1-2: the request goes straight to the admin.
--
-- Safety: the amount and order code are set by the database (never by the app); a transaction number can
-- only be used once; nothing starts before an admin approves; only admins can approve, refuse,
-- stop promotions or change the payment numbers; members can never change a request's status.

-- ───────────────────────── 1. Admins ─────────────────────────
create table if not exists public.app_admins (
  user_id  uuid primary key references auth.users(id) on delete cascade,
  added_at timestamptz not null default now()
);
alter table public.app_admins enable row level security;
revoke all on public.app_admins from anon, authenticated;

-- The SoukMR owner's account (Habib, the first account created on soukmr.com).
-- To add another admin later: insert into public.app_admins (user_id) values ('<their id>');
insert into public.app_admins (user_id)
select id from auth.users where id = '6a0f984a-abf6-43d4-a48f-e0440cb4cc9b'
on conflict (user_id) do nothing;

create or replace function public.is_app_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and exists (select 1 from public.app_admins where user_id = auth.uid())
$$;
revoke execute on function public.is_app_admin() from public, anon;
grant  execute on function public.is_app_admin() to authenticated;

-- ───────────────────────── 2. Where businesses pay ─────────────────────────
create table if not exists public.pay_accounts (
  wallet     text primary key check (wallet in ('bankily','masrvi','sedad')),
  number     text not null check (number ~ '^[0-9]{8}$'),
  holder     text not null default '' check (char_length(holder) <= 60),
  active     boolean not null default true,
  sort       integer not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.pay_accounts enable row level security;
drop policy if exists "pay accounts: active ones are public" on public.pay_accounts;
create policy "pay accounts: active ones are public" on public.pay_accounts for select using (active);
revoke all on public.pay_accounts from anon, authenticated;
grant select (wallet, number, holder, sort) on public.pay_accounts to anon, authenticated;

-- ───────────────────────── 3. Requests: payment fields ─────────────────────────
alter table public.promo_requests
  add column if not exists amount       integer not null default 0,     -- MRU to pay, set by the database
  add column if not exists days         integer not null default 0,
  add column if not exists order_code   text,
  add column if not exists wallet       text,
  add column if not exists tx_ref       text,
  add column if not exists payer_phone  text,
  add column if not exists paid_at      timestamptz,
  add column if not exists reviewed_at  timestamptz,
  add column if not exists reviewed_by  uuid,
  add column if not exists refuse_reason text,
  add column if not exists refuse_note  text,
  add column if not exists banner_id    bigint,
  add column if not exists starts_at    timestamptz,
  add column if not exists ends_at      timestamptz,
  -- banner content written by the business
  add column if not exists slot     text not null default '',
  add column if not exists headline text not null default '',
  add column if not exists body     text not null default '',
  add column if not exists link     text,
  add column if not exists button   text not null default '',
  add column if not exists image    text;

alter table public.promo_requests drop constraint if exists promo_requests_status_check;
alter table public.promo_requests add constraint promo_requests_status_check
  check (status in ('unpaid','new','done','refused','cancelled'));
alter table public.promo_requests drop constraint if exists promo_requests_pay_check;
alter table public.promo_requests add constraint promo_requests_pay_check check (
      (wallet is null or wallet in ('bankily','masrvi','sedad'))
  and (tx_ref is null or tx_ref ~ '^[A-Z0-9]{4,30}$')
  and (payer_phone is null or payer_phone ~ '^[0-9]{8,15}$')
  and (refuse_reason is null or refuse_reason in ('not_received','amount','tx_used','content','other'))
  and char_length(coalesce(refuse_note, '')) <= 300
  and char_length(headline) <= 80 and char_length(body) <= 160 and char_length(button) <= 30
  and (link is null or (char_length(link) <= 300 and link ~ '^(https://[^[:space:]<>"]{3,}|tel:\+?[0-9]{6,15})$'))
  and (image is null or image ~ '^[0-9a-f-]{36}/[A-Za-z0-9._-]{1,80}$')
  and slot in ('','home','cars','realestate','phones','electronics','house','fashion','beauty','animals','jobs','services','parts','other')
);
create unique index if not exists promo_requests_order_code on public.promo_requests (order_code) where order_code is not null;
-- One transaction number can only ever be used once.
create unique index if not exists promo_requests_tx_once on public.promo_requests (wallet, tx_ref) where tx_ref is not null;
create index if not exists promo_requests_status_idx on public.promo_requests (status, created_at);

-- Members may only write the request itself; everything else is filled in by the database.
revoke insert, update, delete on public.promo_requests from anon, authenticated;
grant insert (kind, ad_id, offer, business, note, slot, headline, body, link, button, image) on public.promo_requests to authenticated;
grant select on public.promo_requests to authenticated;

-- Fills in who asked, the price, the order code; checks the ad is theirs and the banner content.
create or replace function public.promo_request_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare o public.promo_offers;
begin
  if public.is_admin_role() and auth.uid() is null then return new; end if;
  new.user_id    := auth.uid();
  new.created_at := now();
  new.name       := coalesce((select name from public.profiles where id = auth.uid()), '');
  new.phone      := coalesce((select phone from auth.users where id = auth.uid()), '');
  new.wallet := null; new.tx_ref := null; new.payer_phone := null; new.paid_at := null;
  new.reviewed_at := null; new.reviewed_by := null; new.refuse_reason := null; new.refuse_note := null;
  new.banner_id := null; new.starts_at := null; new.ends_at := null;

  select * into o from public.promo_offers where key = new.offer and kind = new.kind and active;
  if not found then raise exception 'Unknown offer' using errcode = '23514'; end if;
  new.days   := o.days;
  new.amount := case when o.free_until is not null and o.free_until > now() then 0 else o.price end;
  new.status := case when new.amount > 0 then 'unpaid' else 'new' end;
  new.order_code := 'SMR-' || (1000 + new.id)::text;

  if new.kind = 'ad' then
    select a.title into new.ad_title from public.ads a where a.id = new.ad_id and a.user_id = auth.uid();
    if not found then raise exception 'Not your ad' using errcode = '42501'; end if;
    new.slot := ''; new.headline := ''; new.body := ''; new.link := null; new.button := ''; new.image := null;
  else
    new.ad_id := null; new.ad_title := '';
    new.business := trim(new.business); new.headline := trim(new.headline); new.body := trim(new.body); new.button := trim(new.button);
    if char_length(new.business) = 0 then raise exception 'Business name needed' using errcode = '23514'; end if;
    new.slot := case when o.slot = 'home' then 'home'
                     when new.slot in ('cars','realestate','phones','electronics','house','fashion','beauty','animals','jobs','services','parts','other') then new.slot
                     else 'other' end;
    new.link := nullif(trim(coalesce(new.link, '')), '');
    if new.image is not null and split_part(new.image, '/', 1) <> auth.uid()::text then
      raise exception 'Not your picture' using errcode = '42501';
    end if;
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

-- ───────────────────────── 4. For members ─────────────────────────
-- "I paid": the transaction number from the SMS. Can be corrected until the admin has looked at it.
create or replace function public.promo_pay(req bigint, wallet text, tx text, payer text default null) returns text
language plpgsql security definer set search_path = public as $$
declare r public.promo_requests; t text; p text;
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select * into r from public.promo_requests where id = req and user_id = auth.uid() for update;
  if not found then raise exception 'pay_not_found' using errcode = '42501'; end if;
  if r.amount <= 0 or r.status not in ('unpaid','new') then raise exception 'pay_closed' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.pay_accounts a where a.wallet = promo_pay.wallet and a.active) then
    raise exception 'pay_wallet' using errcode = '23514';
  end if;
  t := upper(regexp_replace(coalesce(tx, ''), '[^A-Za-z0-9]', '', 'g'));
  if t !~ '^[A-Z0-9]{4,30}$' then raise exception 'pay_tx' using errcode = '23514'; end if;
  p := nullif(regexp_replace(coalesce(payer, ''), '[^0-9]', '', 'g'), '');
  if p is not null and p !~ '^[0-9]{8,15}$' then raise exception 'pay_phone' using errcode = '23514'; end if;
  -- A few tries per day at most (stops guessing).
  if (select count(*) from public.promo_requests where user_id = auth.uid() and paid_at > now() - interval '1 day') >= 10 then
    raise exception 'Too many requests today' using errcode = 'P0001';
  end if;
  begin
    update public.promo_requests
       set wallet = promo_pay.wallet, tx_ref = t, payer_phone = p, paid_at = now(), status = 'new'
     where id = req;
  exception when unique_violation then
    raise exception 'pay_tx_used' using errcode = 'P0002';
  end;
  return 'ok';
end $$;

-- Cancel a request that is not paid yet.
create or replace function public.promo_cancel(req bigint) returns text
language plpgsql security definer set search_path = public as $$
begin
  update public.promo_requests set status = 'cancelled'
   where id = req and user_id = auth.uid() and tx_ref is null and status in ('unpaid','new');
  if not found then raise exception 'pay_closed' using errcode = 'P0001'; end if;
  return 'ok';
end $$;
revoke execute on function public.promo_pay(bigint, text, text, text) from public, anon;
revoke execute on function public.promo_cancel(bigint) from public, anon;
grant  execute on function public.promo_pay(bigint, text, text, text) to authenticated;
grant  execute on function public.promo_cancel(bigint) to authenticated;

-- ───────────────────────── 5. For admins (checked inside every function) ─────────────────────────
create or replace function public.admin_promo_list(which text default 'check')
returns table (id bigint, kind text, status text, offer text, days integer, amount integer, order_code text,
  wallet text, tx_ref text, payer_phone text, paid_at timestamptz, created_at timestamptz, reviewed_at timestamptz,
  refuse_reason text, refuse_note text, user_id uuid, name text, phone text, ad_id uuid, ad_title text, ad_photo text,
  business text, note text, slot text, headline text, body text, link text, button text, image text,
  starts_at timestamptz, ends_at timestamptz, tx_seen integer)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_app_admin() then raise exception 'admin_only' using errcode = '42501'; end if;
  return query
  select r.id, r.kind, r.status, r.offer, r.days, r.amount, r.order_code, r.wallet, r.tx_ref, r.payer_phone,
         r.paid_at, r.created_at, r.reviewed_at, r.refuse_reason, r.refuse_note, r.user_id, r.name, r.phone,
         r.ad_id, coalesce(a.title, r.ad_title), a.photos[1], r.business, r.note, r.slot, r.headline, r.body,
         r.link, r.button, r.image, r.starts_at, r.ends_at,
         (select count(*)::int from public.promo_requests x where x.user_id = r.user_id and x.status = 'done')
    from public.promo_requests r left join public.ads a on a.id = r.ad_id
   where case which when 'check' then r.status = 'new'
                    when 'unpaid' then r.status = 'unpaid'
                    else r.status in ('done','refused','cancelled') end
   order by case when which = 'check' then coalesce(r.paid_at, r.created_at) end asc,
            coalesce(r.reviewed_at, r.created_at) desc
   limit 200;
end $$;

create or replace function public.admin_promo_counts() returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_app_admin() then raise exception 'admin_only' using errcode = '42501'; end if;
  return json_build_object(
    'check',  (select count(*) from public.promo_requests where status = 'new'),
    'unpaid', (select count(*) from public.promo_requests where status = 'unpaid'),
    'live',   (select count(*) from public.ads where promo_until > now())
              + (select count(*) from public.promo_banners where ends_at > now()));
end $$;

-- One tap: the promotion starts now.
create or replace function public.admin_promo_approve(req bigint) returns text
language plpgsql security definer set search_path = public as $$
declare r public.promo_requests; u timestamptz; b bigint;
begin
  if not public.is_app_admin() then raise exception 'admin_only' using errcode = '42501'; end if;
  select * into r from public.promo_requests where id = req for update;
  if not found then raise exception 'pay_not_found'; end if;
  if r.status <> 'new' then raise exception 'pay_closed' using errcode = 'P0001'; end if;
  if r.days < 1 then r.days := coalesce((select days from public.promo_offers where key = r.offer), 7); end if;
  if r.kind = 'ad' then
    update public.ads
       set promo_until = greatest(coalesce(promo_until, now()), now()) + make_interval(days => r.days),
           expires_at  = greatest(expires_at, greatest(coalesce(promo_until, now()), now()) + make_interval(days => r.days) + interval '1 day'),
           status      = case when status = 'hidden' then status else 'active' end
     where id = r.ad_id
     returning promo_until into u;
    if u is null then raise exception 'pay_ad_gone'; end if;
  else
    insert into public.promo_banners (slot, advertiser, title, body, image, link, button, ends_at)
    values (case when r.slot = '' then (case when (select slot from public.promo_offers where key = r.offer) = 'home' then 'home' else 'other' end) else r.slot end,
            left(coalesce(nullif(r.business, ''), r.name, 'SoukMR'), 60),
            left(coalesce(nullif(r.headline, ''), nullif(r.business, ''), r.name), 80),
            r.body, r.image, r.link, r.button, now() + make_interval(days => r.days))
    returning id, ends_at into b, u;
  end if;
  update public.promo_requests
     set status = 'done', reviewed_at = now(), reviewed_by = auth.uid(), banner_id = b,
         starts_at = now(), ends_at = u
   where id = req;
  return 'ok';
end $$;

create or replace function public.admin_promo_refuse(req bigint, reason text, note text default '') returns text
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_app_admin() then raise exception 'admin_only' using errcode = '42501'; end if;
  update public.promo_requests
     set status = 'refused', refuse_reason = admin_promo_refuse.reason,
         refuse_note = left(trim(coalesce(admin_promo_refuse.note, '')), 300),
         reviewed_at = now(), reviewed_by = auth.uid()
   where id = req and status in ('new','unpaid');
  if not found then raise exception 'pay_closed' using errcode = 'P0001'; end if;
  return 'ok';
end $$;

-- Everything running now, to stop it early if needed.
create or replace function public.admin_promo_running()
returns table (kind text, ref text, title text, who text, photo text, slot text, ends_at timestamptz, views integer, clicks integer)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_app_admin() then raise exception 'admin_only' using errcode = '42501'; end if;
  return query
    select 'ad'::text, a.id::text, a.title, a.seller_name, a.photos[1], a.cat, a.promo_until, null::int, null::int
      from public.ads a where a.promo_until > now()
    union all
    select 'banner'::text, b.id::text, coalesce(nullif(b.title, ''), b.advertiser), b.advertiser, b.image, b.slot, b.ends_at, b.views, b.clicks
      from public.promo_banners b where b.ends_at > now()
    order by 7;
end $$;

create or replace function public.admin_promo_stop(kind text, ref text) returns text
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_app_admin() then raise exception 'admin_only' using errcode = '42501'; end if;
  if kind = 'ad' then update public.ads set promo_until = null where id = ref::uuid;
  elsif kind = 'banner' then update public.promo_banners set ends_at = greatest(starts_at + interval '1 second', now()) where id = ref::bigint;
  else raise exception 'bad kind'; end if;
  return 'ok';
end $$;

-- Payment numbers shown to businesses. Empty number = remove that wallet.
create or replace function public.admin_set_pay_account(wallet text, number text, holder text default '') returns text
language plpgsql security definer set search_path = public as $$
declare w text := admin_set_pay_account.wallet;
        n text := regexp_replace(coalesce(admin_set_pay_account.number, ''), '[^0-9]', '', 'g');
        h text := left(trim(coalesce(admin_set_pay_account.holder, '')), 60);
begin
  if not public.is_app_admin() then raise exception 'admin_only' using errcode = '42501'; end if;
  if w is null or w not in ('bankily','masrvi','sedad') then raise exception 'pay_wallet'; end if;
  if n = '' then delete from public.pay_accounts p where p.wallet = w; return 'removed'; end if;
  if n !~ '^[0-9]{8}$' then raise exception 'pay_number' using errcode = '23514'; end if;
  insert into public.pay_accounts as p (wallet, number, holder, sort, updated_at)
  values (w, n, h, case w when 'bankily' then 1 when 'masrvi' then 2 else 3 end, now())
  on conflict on constraint pay_accounts_pkey do update
     set number = excluded.number, holder = excluded.holder, active = true, updated_at = now();
  return 'ok';
end $$;

revoke execute on function public.admin_promo_list(text)            from public, anon;
revoke execute on function public.admin_promo_counts()              from public, anon;
revoke execute on function public.admin_promo_approve(bigint)       from public, anon;
revoke execute on function public.admin_promo_refuse(bigint, text, text) from public, anon;
revoke execute on function public.admin_promo_running()             from public, anon;
revoke execute on function public.admin_promo_stop(text, text)      from public, anon;
revoke execute on function public.admin_set_pay_account(text, text, text) from public, anon;
grant  execute on function public.admin_promo_list(text)            to authenticated;
grant  execute on function public.admin_promo_counts()              to authenticated;
grant  execute on function public.admin_promo_approve(bigint)       to authenticated;
grant  execute on function public.admin_promo_refuse(bigint, text, text) to authenticated;
grant  execute on function public.admin_promo_running()             to authenticated;
grant  execute on function public.admin_promo_stop(text, text)      to authenticated;
grant  execute on function public.admin_set_pay_account(text, text, text) to authenticated;

-- Older requests (before this update) keep working: they show as "to check" with nothing to pay.
update public.promo_requests set order_code = 'SMR-' || (1000 + id)::text where order_code is null;
update public.promo_requests r set days = o.days from public.promo_offers o where r.days = 0 and o.key = r.offer;
