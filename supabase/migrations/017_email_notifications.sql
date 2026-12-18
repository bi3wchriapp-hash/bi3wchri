-- 017 · E-mail notifications for chat messages and price offers.
-- Run once in Supabase: SQL Editor > New query > paste this whole file > Run.
-- Safe to run more than once. Safe to run before or after the matching website update.
--
-- What it does:
--  • A member can add an e-mail address in Account (optional: signing in still uses the phone number only).
--    The address counts only after the member typed the 6-digit code that was e-mailed to it.
--  • When someone writes to them or makes a price offer and they haven't read it after 2 minutes,
--    SoukMR (the website's server, "the Worker") sends one e-mail about that chat.
--  • No spam: at most one e-mail per chat every 15 minutes, 20 a day per member, and a daily total
--    that stays inside the free plan of the e-mail service. Every e-mail has an unsubscribe link.
--
-- Nobody can read e-mail addresses through the website's database link: they are kept in a separate,
-- closed part of the database ("private"), and only the functions below touch them.
-- The Worker proves itself with a long random key that this file creates (shown at the very end:
-- save it in Cloudflare as the secret EMAIL_KEY).

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- The Worker's key (one row). Made once; running this file again keeps the same key.
create table if not exists private.email_key (
  id  boolean primary key default true check (id),
  key text not null default encode(extensions.gen_random_bytes(24), 'hex')
);
insert into private.email_key (id) values (true) on conflict (id) do nothing;

-- Settings: the most e-mails SoukMR may send in 24 hours (the free e-mail plan allows 100 a day).
create table if not exists private.email_cfg (
  id        boolean primary key default true check (id),
  daily_cap integer not null default 95 check (daily_cap between 0 and 100000)
);
insert into private.email_cfg (id) values (true) on conflict (id) do nothing;

-- One row per member who added an e-mail address.
create table if not exists private.user_emails (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  email       text,                          -- the confirmed address (null until confirmed)
  verified_at timestamptz,
  notify      boolean not null default true, -- e-mails on/off
  unsub       uuid not null default gen_random_uuid(), -- secret part of the unsubscribe link
  pend_email  text,                          -- address waiting for its code
  code_hash   text,
  code_exp    timestamptz,
  code_tries  integer not null default 0,
  created_at  timestamptz not null default now(),
  check (email is null or char_length(email) between 6 and 254),
  check (pend_email is null or char_length(pend_email) between 6 and 254)
);
create unique index if not exists user_emails_unsub_idx on private.user_emails (unsub);

-- Every e-mail sent (codes and notifications): used for the limits above. Kept 30 days.
create table if not exists private.email_log (
  id      bigint generated always as identity primary key,
  user_id uuid references auth.users(id) on delete cascade,
  kind    text not null check (kind in ('code', 'msg')),
  conv    uuid,
  to_email text not null,
  sent_at timestamptz not null default now()
);
create index if not exists email_log_time_idx on private.email_log (sent_at);
create index if not exists email_log_user_idx on private.email_log (user_id, conv, sent_at);
create index if not exists email_log_to_idx   on private.email_log (to_email, sent_at);

revoke all on all tables in schema private from public, anon, authenticated;
-- Row security on, with no rules: nobody but the functions below can use these tables.
alter table private.email_key   enable row level security;
alter table private.email_cfg   enable row level security;
alter table private.user_emails enable row level security;
alter table private.email_log   enable row level security;

-- Finding recent unread messages quickly.
create index if not exists messages_created_idx on public.messages (created_at);

-- A simple, strict check of an address's shape (the code e-mail proves it really works).
create or replace function private.email_ok(e text) returns boolean
language sql immutable set search_path = '' as $$
  select e is not null and char_length(e) between 6 and 254
     and e ~ '^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,24}$'
     and e !~ '\.\.';
$$;

create or replace function private.key_ok(k text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(k, '') <> '' and exists (select 1 from private.email_key where key = k);
$$;

-- How many e-mails were sent in the last 24 hours (all of SoukMR).
create or replace function private.sent_24h() returns integer
language sql stable security definer set search_path = '' as $$
  select count(*)::integer from private.email_log where sent_at > now() - interval '24 hours';
$$;

create or replace function private.code_hash(code text, uid uuid) returns text
language sql immutable set search_path = '' as $$
  select encode(extensions.digest(code || ':' || uid::text, 'sha256'), 'hex');
$$;

-- ───────────── For the member (signed in), called from the app ─────────────

-- My e-mail settings: {email, notify, pending}. Null address = none added yet.
create or replace function public.email_status() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce((select jsonb_build_object('email', e.email, 'notify', e.notify,
                          'pending', case when e.code_exp > now() then e.pend_email end)
                     from private.user_emails e where e.user_id = auth.uid()),
                  jsonb_build_object('email', null, 'notify', true, 'pending', null));
$$;

-- I typed the code that was e-mailed to me. Answers 'ok' or an error code the app translates.
create or replace function public.email_confirm(code text) returns text
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); r private.user_emails;
begin
  if me is null then raise exception 'email_signin' using errcode = '42501'; end if;
  select * into r from private.user_emails where user_id = me for update;
  if r.user_id is null or r.pend_email is null or r.code_hash is null then return 'email_nocode'; end if;
  if r.code_exp < now() then return 'email_expired'; end if;
  if r.code_tries >= 5 then return 'email_tries'; end if;
  if private.code_hash(regexp_replace(coalesce(code, ''), '\D', '', 'g'), me) <> r.code_hash then
    update private.user_emails set code_tries = code_tries + 1 where user_id = me;
    return case when r.code_tries + 1 >= 5 then 'email_tries' else 'email_bad_code' end;
  end if;
  update private.user_emails
     set email = r.pend_email, verified_at = now(), notify = true, unsub = gen_random_uuid(),
         pend_email = null, code_hash = null, code_exp = null, code_tries = 0
   where user_id = me;
  return 'ok';
end $$;

-- E-mails on or off.
create or replace function public.email_set_notify(on_ boolean) returns void
language sql security definer set search_path = '' as $$
  update private.user_emails set notify = coalesce(on_, false) where user_id = auth.uid();
$$;

-- Remove my address completely.
create or replace function public.email_remove() returns void
language sql security definer set search_path = '' as $$
  delete from private.user_emails where user_id = auth.uid();
$$;

revoke all on function public.email_status()               from public, anon;
revoke all on function public.email_confirm(text)          from public, anon;
revoke all on function public.email_set_notify(boolean)    from public, anon;
revoke all on function public.email_remove()               from public, anon;
grant execute on function public.email_status()            to authenticated;
grant execute on function public.email_confirm(text)       to authenticated;
grant execute on function public.email_set_notify(boolean) to authenticated;
grant execute on function public.email_remove()            to authenticated;

-- ───────────── For the Worker only (needs the key) ─────────────

-- A new 6-digit code for this member and address. The Worker checked who the member is (their sign-in)
-- and e-mails the code. Limits: one code a minute, 5 a day per member, 3 a day to the same address,
-- and codes for everyone together use at most a third of the day's e-mails.
create or replace function public.email_code_new(k text, uid uuid, addr text)
returns table (code text, lang text)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare c text; e text := lower(btrim(coalesce(addr, ''))); last_at timestamptz;
begin
  if not private.key_ok(k) then raise exception 'email_key' using errcode = '42501'; end if;
  if uid is null or not exists (select 1 from auth.users u where u.id = uid and u.phone_confirmed_at is not null)
    then raise exception 'email_signin' using errcode = '42501'; end if;
  if not private.email_ok(e) then raise exception 'email_bad' using errcode = '22023'; end if;
  if exists (select 1 from private.user_emails x where x.user_id = uid and x.email = e)
    then raise exception 'email_same' using errcode = '22023'; end if;
  select max(l.sent_at) into last_at from private.email_log l where l.user_id = uid and l.kind = 'code';
  if last_at > now() - interval '60 seconds' then raise exception 'email_wait' using errcode = 'P0001'; end if;
  if (select count(*) from private.email_log l where l.user_id = uid and l.kind = 'code' and l.sent_at > now() - interval '24 hours') >= 5
     or (select count(*) from private.email_log l where l.to_email = e and l.kind = 'code' and l.sent_at > now() - interval '24 hours') >= 3
    then raise exception 'email_limit' using errcode = 'P0001'; end if;
  if private.sent_24h() >= (select daily_cap from private.email_cfg)
     -- codes may use at most a third of the day's e-mails, so chat e-mails always have room
     or (select count(*) from private.email_log l where l.kind = 'code' and l.sent_at > now() - interval '24 hours')
        >= (select daily_cap from private.email_cfg) / 3
    then raise exception 'email_busy' using errcode = 'P0001'; end if;

  c := lpad((('x' || encode(extensions.gen_random_bytes(4), 'hex'))::bit(32)::bigint % 1000000)::text, 6, '0');
  insert into private.user_emails (user_id, pend_email, code_hash, code_exp, code_tries)
       values (uid, e, private.code_hash(c, uid), now() + interval '15 minutes', 0)
  on conflict (user_id) do update
       set pend_email = excluded.pend_email, code_hash = excluded.code_hash,
           code_exp = excluded.code_exp, code_tries = 0;
  insert into private.email_log (user_id, kind, to_email) values (uid, 'code', e);
  return query select c, coalesce((select p.lang from public.profiles p where p.id = uid), 'ar');
end $$;

-- The e-mails to send now, one per member and chat, already counted as sent (so never twice).
-- A message is e-mailed when: it is between 2 minutes and 24 hours old, still unread, written after the
-- member confirmed the address, newer than the last e-mail about that chat, and that e-mail is 15+ minutes old.
create or replace function public.email_due(k text, max_rows integer default 40)
returns table (log_id bigint, to_email text, lang text, unsub uuid, conv uuid, ad_title text,
               from_name text, body text, offer_act text, n integer)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare room integer;
begin
  if not private.key_ok(k) then raise exception 'email_key' using errcode = '42501'; end if;
  -- One run at a time (the Worker runs every 2 minutes; this stops two overlapping runs sending twice).
  if not pg_try_advisory_xact_lock(hashtext('soukmr_email_due')) then return; end if;
  room := least(greatest(coalesce(max_rows, 40), 0), 45,
                (select daily_cap from private.email_cfg) - private.sent_24h());
  if room <= 0 then return; end if;

  return query
  with cand as (
    select m.id, m.conversation_id as cv, m.sender_name, m.body as mbody, m.offer_act as act, m.created_at,
           case when c.buyer_id = m.sender_id then c.seller_id else c.buyer_id end as rcpt, c.ad_title as title
      from public.messages m
      join public.conversations c on c.id = m.conversation_id
     where m.created_at > now() - interval '24 hours'
       and m.created_at < now() - interval '2 minutes'
       and m.read_at is null
  ), ok as (
    select cand.*, e.email, e.unsub as tok
      from cand
      join private.user_emails e on e.user_id = cand.rcpt
     where e.email is not null and e.notify and cand.created_at > e.verified_at
       and cand.created_at > coalesce((select max(l.sent_at) from private.email_log l
                                        where l.user_id = cand.rcpt and l.conv = cand.cv and l.kind = 'msg'), '-infinity')
       and not exists (select 1 from private.email_log l where l.user_id = cand.rcpt and l.conv = cand.cv
                          and l.kind = 'msg' and l.sent_at > now() - interval '15 minutes')
       and (select count(*) from private.email_log l where l.user_id = cand.rcpt and l.kind = 'msg'
               and l.sent_at > now() - interval '24 hours') < 20
  ), grp as (
    select distinct on (ok.rcpt, ok.cv) ok.rcpt, ok.cv, ok.email, ok.tok, ok.title, ok.sender_name, ok.mbody, ok.act,
           count(*) over (partition by ok.rcpt, ok.cv)::integer as cnt, ok.created_at
      from ok
     order by ok.rcpt, ok.cv, ok.created_at desc
  ), pick as (
    select * from grp order by grp.created_at limit room
  ), logged as (
    insert into private.email_log (user_id, kind, conv, to_email)
    select pick.rcpt, 'msg', pick.cv, pick.email from pick
    returning email_log.id, email_log.user_id, email_log.conv as lconv
  )
  select logged.id, pick.email, coalesce(p.lang, 'ar'), pick.tok, pick.cv, pick.title,
         pick.sender_name, left(pick.mbody, 300), pick.act, pick.cnt
    from logged
    join pick on pick.rcpt = logged.user_id and pick.cv = logged.lconv
    left join public.profiles p on p.id = pick.rcpt;
end $$;

-- The e-mail service refused for a passing reason (busy, down): forget these, they are tried again next run.
create or replace function public.email_unlog(k text, ids bigint[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.key_ok(k) then raise exception 'email_key' using errcode = '42501'; end if;
  delete from private.email_log where id = any(ids) and kind = 'msg';
end $$;

-- Unsubscribe link: switch the e-mails off. Answers the member's language, or null for an unknown link.
create or replace function public.email_unsub(k text, tok uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare u uuid;
begin
  if not private.key_ok(k) then raise exception 'email_key' using errcode = '42501'; end if;
  update private.user_emails set notify = false where unsub = tok returning user_id into u;
  if u is null then return null; end if;
  return coalesce((select p.lang from public.profiles p where p.id = u), 'ar');
end $$;

-- Tidy-up: forget log lines older than 30 days (runs with the Worker).
create or replace function public.email_tidy(k text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.key_ok(k) then raise exception 'email_key' using errcode = '42501'; end if;
  delete from private.email_log where sent_at < now() - interval '30 days';
end $$;

revoke all on function public.email_code_new(text, uuid, text) from public;
revoke all on function public.email_due(text, integer)         from public;
revoke all on function public.email_unlog(text, bigint[])      from public;
revoke all on function public.email_unsub(text, uuid)          from public;
revoke all on function public.email_tidy(text)                 from public;
-- The Worker calls with the website's public key, so "anon" may call them; without the secret key they refuse.
grant execute on function public.email_code_new(text, uuid, text) to anon;
grant execute on function public.email_due(text, integer)         to anon;
grant execute on function public.email_unlog(text, bigint[])      to anon;
grant execute on function public.email_unsub(text, uuid)          to anon;
grant execute on function public.email_tidy(text)                 to anon;
revoke all on all functions in schema private from public, anon, authenticated;

-- ───────────── Last step ─────────────
-- The result below is the Worker's key: save it in Cloudflare as the secret EMAIL_KEY.
-- Never share it in a chat.
select key as email_key from private.email_key;
