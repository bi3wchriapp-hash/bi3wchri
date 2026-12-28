-- 018 · Phone notifications (web push) and saved searches.
-- Run once in Supabase: SQL Editor > New query > paste this whole file > Run.
-- Safe to run more than once. Safe to run before or after the matching website update. Needs 017.
--
-- What it does:
--  • A member can switch on notifications on their phone or computer (Account). When someone writes to them
--    or makes a price offer and they aren't already reading it, that device shows a notification.
--  • A member can save a search (category, city, price, details...). When a new ad matches, they get a notification:
--    the first one within about a minute, then at most one an hour for each search.
--
-- Everything is kept in the closed part of the database ("private"): nobody can read devices or searches
-- through the website's database link. Members only reach their own through the functions below, and the
-- website's server ("the Worker") proves itself with the same secret key as for e-mails (EMAIL_KEY, migration 017).
-- Nothing new has to be copied into Cloudflare.

do $$ begin
  if to_regprocedure('private.key_ok(text)') is null then
    raise exception 'Please run 017_email_notifications.sql first.';
  end if;
end $$;

-- ───────────── Tables ─────────────

-- The website's own push identity (one row, made by the Worker the first time it needs it) and its
-- signed passes for each push service (kept because Apple asks not to renew them more than once an hour).
create table if not exists private.push_keys (
  id   boolean primary key default true check (id),
  pub  text not null,
  priv text not null,
  jwts jsonb not null default '{}'::jsonb
);

-- One row per phone or computer with notifications on.
create table if not exists private.push_subs (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references auth.users(id) on delete cascade,
  endpoint   text not null unique check (char_length(endpoint) between 20 and 1000),
  p256dh     text not null check (p256dh ~ '^[A-Za-z0-9_-]{87}$'),
  auth       text not null check (auth ~ '^[A-Za-z0-9_-]{22}$'),
  lang       text not null default 'ar',
  created_at timestamptz not null default now(),
  seen_at    timestamptz not null default now()
);
create index if not exists push_subs_user_idx on private.push_subs (user_id);

-- The last message already notified, per member and chat (so each message is notified once).
create table if not exists private.push_last (
  user_id uuid not null references auth.users(id) on delete cascade,
  conv    uuid not null references public.conversations(id) on delete cascade,
  last_id bigint not null,
  primary key (user_id, conv)
);

-- Notifications waiting to be sent. The Worker deletes a row once the push service took it;
-- otherwise it is tried again 2 minutes later, 3 times in all.
create table if not exists private.push_out (
  id         bigint generated always as identity primary key,
  sub_id     bigint not null references private.push_subs(id) on delete cascade,
  kind       text not null check (kind in ('msg', 'ads')),
  ref        text not null,
  data       jsonb not null,
  tries      integer not null default 0,
  next_at    timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index if not exists push_out_next_idx on private.push_out (next_at);
create index if not exists push_out_sub_idx  on private.push_out (sub_id, kind, ref);

-- Saved searches. crit holds the filters exactly as the website uses them (cleaned by search_norm below).
create table if not exists private.searches (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  label      text not null check (char_length(label) between 1 and 120),
  crit       jsonb not null,
  notify     boolean not null default true,
  created_at timestamptz not null default now(),
  seen_at    timestamptz not null default now(), -- when the member last opened it (for the "new" count)
  pushed_at  timestamptz
);
create unique index if not exists searches_same_idx on private.searches (user_id, md5(crit::text));

-- New ads found for each saved search.
create table if not exists private.search_hits (
  search_id uuid not null references private.searches(id) on delete cascade,
  ad_id     uuid not null references public.ads(id) on delete cascade,
  at        timestamptz not null default now(),
  pushed    boolean not null default false,
  primary key (search_id, ad_id)
);
create index if not exists search_hits_ad_idx on private.search_hits (ad_id);
create index if not exists search_hits_new_idx on private.search_hits (search_id) where not pushed;

-- Ads already compared with the saved searches.
create table if not exists private.ads_checked (
  ad_id uuid primary key references public.ads(id) on delete cascade,
  at    timestamptz not null default now()
);

revoke all on all tables in schema private from public, anon, authenticated;
alter table private.push_keys   enable row level security;
alter table private.push_subs   enable row level security;
alter table private.push_last   enable row level security;
alter table private.push_out    enable row level security;
alter table private.searches    enable row level security;
alter table private.search_hits enable row level security;
alter table private.ads_checked enable row level security;

-- ───────────── Helpers ─────────────

-- Only the real push services of Google, Mozilla, Apple and Microsoft: the Worker never calls any other address.
create or replace function private.push_host_ok(e text) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(e, '') ~ '^https://([a-z0-9-]+\.)*(googleapis\.com|google\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)/[!-~]+$';
$$;

-- Is this ad online? (the "sale" column comes with migration 019: a sold ad is not announced)
create or replace function private.ad_live(a public.ads) returns boolean
language sql stable set search_path = '' as $$
  select a.status = 'active' and a.expires_at > now() and coalesce(to_jsonb(a) ->> 'sale', '') <> 'sold';
$$;

-- Cleans a search sent by the website: only known filters, short texts, whole prices. Empty search = error.
create or replace function private.search_norm(s jsonb) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare r jsonb := '{}'::jsonb; x jsonb := '{}'::jsonb; k text; v text; n integer := 0;
begin
  if s is null or jsonb_typeof(s) <> 'object' then raise exception 'search_bad' using errcode = '22023'; end if;
  v := lower(btrim(regexp_replace(coalesce(s ->> 'q', ''), '\s+', ' ', 'g')));
  if v <> '' then r := r || jsonb_build_object('q', left(v, 60)); end if;
  v := coalesce(s ->> 'cat', '');
  if v <> '' then
    if v !~ '^[a-z]{2,20}$' then raise exception 'search_bad' using errcode = '22023'; end if;
    r := r || jsonb_build_object('cat', v);
  end if;
  v := coalesce(s ->> 'city', '');
  if v <> '' then
    if v !~ '^[A-Za-z0-9_-]{2,20}$' then raise exception 'search_bad' using errcode = '22023'; end if;
    r := r || jsonb_build_object('city', v);
    v := left(btrim(coalesce(s ->> 'sec', '')), 40);
    if v <> '' then r := r || jsonb_build_object('sec', v); end if;
  end if;
  foreach k in array array['min', 'max'] loop
    v := coalesce(s ->> k, '');
    if v <> '' then
      if v !~ '^[0-9]{1,12}$' then raise exception 'search_bad' using errcode = '22023'; end if;
      r := r || jsonb_build_object(k, v);
    end if;
  end loop;
  v := coalesce(s ->> 'st', '');
  if v in ('pro', 'priv') then r := r || jsonb_build_object('st', v); end if;
  if jsonb_typeof(s -> 'xf') = 'object' and r ? 'cat' then
    for k, v in select key, btrim(value) from jsonb_each_text(s -> 'xf') loop
      if coalesce(v, '') = '' then continue; end if;
      n := n + 1;
      if n > 20 or k !~ '^[a-z]{2,20}(\|(min|max))?$' or char_length(v) > 40
         or (k like '%|%' and v !~ '^[0-9]{1,12}$') then
        raise exception 'search_bad' using errcode = '22023';
      end if;
      x := x || jsonb_build_object(k, v);
    end loop;
    if x <> '{}'::jsonb then r := r || jsonb_build_object('xf', x); end if;
  end if;
  if r - 'st' = '{}'::jsonb then raise exception 'search_empty' using errcode = '22023'; end if;
  return r;
end $$;

-- Does an ad match a saved search? Same rules as the list on the website (render() and xOk() in src/main.js).
create or replace function private.search_match(c jsonb, a public.ads) returns boolean
language plpgsql stable set search_path = '' as $$
declare k text; v text; f text; av text; pro boolean;
begin
  if c ? 'cat' and a.cat <> c ->> 'cat' then return false; end if;
  if c ? 'city' and a.city <> c ->> 'city' then return false; end if;
  if c ? 'sec' then
    if a.city = 'other' then
      if lower(btrim(a.sec)) <> lower(c ->> 'sec') then return false; end if;
    elsif a.sec <> c ->> 'sec' then return false; end if;
  end if;
  if c ? 'min' and (a.price is null or a.price < (c ->> 'min')::bigint) then return false; end if;
  if c ? 'max' and (a.price is null or a.price > (c ->> 'max')::bigint) then return false; end if;
  if c ? 'st' then
    pro := exists (select 1 from public.shops s where s.id = a.user_id and s.open);
    if pro <> (c ->> 'st' = 'pro') then return false; end if;
  end if;
  if c ? 'q' and strpos(lower(regexp_replace(a.title || ' ' || a.descr || ' '
       || coalesce((select string_agg(e.value, ' ') from jsonb_each_text(a.extra) e), '')
       || case when a.city = 'other' then ' ' || a.sec else '' end, '\s+', ' ', 'g')), c ->> 'q') = 0 then
    return false;
  end if;
  if c ? 'xf' then
    for k, v in select key, value from jsonb_each_text(c -> 'xf') loop
      f := split_part(k, '|', 1);
      av := a.extra ->> f;
      if k like '%|%' then
        if av is null or av !~ '^[0-9]{1,15}(\.[0-9]+)?$' then return false; end if;
        if k like '%|min' and av::numeric < v::numeric then return false; end if;
        if k like '%|max' and av::numeric > v::numeric then return false; end if;
      elsif f in ('model', 'size') then  -- free text: contains
        if strpos(lower(coalesce(av, '')), lower(v)) = 0 then return false; end if;
      elsif av is distinct from v then return false;
      end if;
    end loop;
  end if;
  return true;
end $$;

-- ───────────── For the member (signed in), called from the app ─────────────

-- Notifications on for this device (also called again when the app opens, to keep the language up to date).
create or replace function public.push_save(endpoint text, p256dh text, auth text, lang text default 'ar') returns void
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_variable
declare me uuid := auth.uid(); l text := case when lang in ('ar','fr','en','de','es','ff','wo') then lang else 'ar' end;
begin
  if me is null or not public.phone_ok() then raise exception 'push_signin' using errcode = '42501'; end if;
  if not private.push_host_ok(endpoint) then raise exception 'push_bad' using errcode = '22023'; end if;
  -- The device belonged to another member (they shared the phone): start fresh, nothing of theirs stays queued.
  delete from private.push_subs s where s.endpoint = push_save.endpoint and s.user_id <> me;
  insert into private.push_subs as s (user_id, endpoint, p256dh, auth, lang)
       values (me, endpoint, p256dh, auth, l)
  on conflict on constraint push_subs_endpoint_key do update
       set p256dh = excluded.p256dh, auth = excluded.auth, lang = excluded.lang, seen_at = now();
  -- At most 10 devices each: the ones not used for the longest time go.
  delete from private.push_subs s where s.user_id = me and s.id not in
    (select x.id from private.push_subs x where x.user_id = me order by x.seen_at desc, x.id desc limit 10);
end $$;

-- Is this device switched on for me?
create or replace function public.push_has(endpoint text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.push_subs s where s.endpoint = push_has.endpoint and s.user_id = auth.uid());
$$;

create or replace function public.push_remove(endpoint text) returns void
language sql security definer set search_path = '' as $$
  delete from private.push_subs s where s.endpoint = push_remove.endpoint and s.user_id = auth.uid();
$$;

-- My saved searches, newest first, with the number of new ads since I last opened each one.
create or replace function public.my_searches()
returns table (id uuid, label text, crit jsonb, notify boolean, created_at timestamptz, fresh integer)
language sql stable security definer set search_path = '' as $$
  select s.id, s.label, s.crit, s.notify, s.created_at,
         (select count(*)::integer from private.search_hits h join public.ads a on a.id = h.ad_id
           where h.search_id = s.id and h.at > s.seen_at and private.ad_live(a))
    from private.searches s where s.user_id = auth.uid() order by s.created_at desc, s.id;
$$;

-- Save a search. The same search twice is kept once (and its notifications go on again). At most 20 each.
create or replace function public.search_save(s jsonb, label text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); c jsonb; l text; r uuid;
begin
  if me is null or not public.phone_ok() then raise exception 'search_signin' using errcode = '42501'; end if;
  c := private.search_norm(s);
  l := left(btrim(regexp_replace(coalesce(search_save.label, ''), '[[:cntrl:]\s]+', ' ', 'g')), 120);
  if l = '' then l := 'SoukMR'; end if;
  -- One save at a time per member, so the limit can't be passed by saving twice at once.
  perform pg_advisory_xact_lock(hashtext('soukmr_search_' || me::text));
  select x.id into r from private.searches x where x.user_id = me and md5(x.crit::text) = md5(c::text);
  if r is not null then
    perform public.search_notify(r, true);
    update private.searches x set label = l where x.id = r;
    return r;
  end if;
  if (select count(*) from private.searches x where x.user_id = me) >= 20 then
    raise exception 'search_limit' using errcode = 'P0001';
  end if;
  insert into private.searches (user_id, label, crit) values (me, l, c) returning searches.id into r;
  return r;
end $$;

-- The bell of one search on or off. Ads found while it was off are not announced later.
create or replace function public.search_notify(sid uuid, on_ boolean) returns void
language sql security definer set search_path = '' as $$
  update private.search_hits h set pushed = true from private.searches s
   where h.search_id = s.id and s.id = sid and s.user_id = auth.uid() and not s.notify and not h.pushed;
  update private.searches set notify = coalesce(on_, false) where id = sid and user_id = auth.uid();
$$;

-- I opened this search: its new ads are seen.
create or replace function public.search_seen(sid uuid) returns void
language sql security definer set search_path = '' as $$
  update private.searches set seen_at = now() where id = sid and user_id = auth.uid();
$$;

create or replace function public.search_delete(sid uuid) returns void
language sql security definer set search_path = '' as $$
  delete from private.searches where id = sid and user_id = auth.uid();
$$;

revoke all on function public.push_save(text, text, text, text) from public, anon;
revoke all on function public.push_has(text)                    from public, anon;
revoke all on function public.push_remove(text)                 from public, anon;
revoke all on function public.my_searches()                     from public, anon;
revoke all on function public.search_save(jsonb, text)          from public, anon;
revoke all on function public.search_notify(uuid, boolean)      from public, anon;
revoke all on function public.search_seen(uuid)                 from public, anon;
revoke all on function public.search_delete(uuid)               from public, anon;
grant execute on function public.push_save(text, text, text, text) to authenticated;
grant execute on function public.push_has(text)                    to authenticated;
grant execute on function public.push_remove(text)                 to authenticated;
grant execute on function public.my_searches()                     to authenticated;
grant execute on function public.search_save(jsonb, text)          to authenticated;
grant execute on function public.search_notify(uuid, boolean)      to authenticated;
grant execute on function public.search_seen(uuid)                 to authenticated;
grant execute on function public.search_delete(uuid)               to authenticated;

-- ───────────── For the Worker only (needs the key) ─────────────

-- The push identity. The Worker offers a new pair; the first one ever offered is kept for good.
create or replace function public.push_identity(k text, new_pub text default null, new_priv text default null)
returns table (pub text, priv text, jwts jsonb)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
begin
  if not private.key_ok(k) then raise exception 'push_key' using errcode = '42501'; end if;
  if new_pub ~ '^[A-Za-z0-9_-]{87}$' and new_priv ~ '^[A-Za-z0-9_-]{43}$' then
    insert into private.push_keys (pub, priv) values (new_pub, new_priv) on conflict (id) do nothing;
  end if;
  return query select x.pub, x.priv, x.jwts from private.push_keys x;
end $$;

create or replace function public.push_jwt(k text, aud text, tok text, exp bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.key_ok(k) then raise exception 'push_key' using errcode = '42501'; end if;
  update private.push_keys set jwts = jwts || jsonb_build_object(aud, jsonb_build_object('t', tok, 'exp', exp));
end $$;

-- Finds what is new (messages, offers, ads for saved searches), queues it, and hands out the notifications to send now.
create or replace function public.push_due(k text, max_rows integer default 15)
returns table (id bigint, sub_id bigint, endpoint text, p256dh text, auth text, lang text, kind text, data jsonb)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare r record; a public.ads; cnt integer; since timestamptz;
begin
  if not private.key_ok(k) then raise exception 'push_key' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtext('soukmr_push_due'));

  -- 1. Chats with an unread message newer than the last one notified. Messages are left 2 seconds so that
  --    someone who has the chat open (and reads it at once) gets no notification.
  for r in
    select g.rcpt, g.cv, g.top_id, m.sender_name, m.body, m.offer_act, o.price, c.ad_title,
           (select count(*)::integer from public.messages u where u.conversation_id = g.cv and u.sender_id <> g.rcpt
               and u.read_at is null and u.created_at > now() - interval '24 hours') as n
      from (select case when c0.buyer_id = m0.sender_id then c0.seller_id else c0.buyer_id end as rcpt,
                   m0.conversation_id as cv, max(m0.id) as top_id
              from public.messages m0 join public.conversations c0 on c0.id = m0.conversation_id
             where m0.created_at > now() - interval '6 hours' and m0.created_at < now() - interval '2 seconds'
               and m0.read_at is null
             group by 1, 2) g
      join public.messages m on m.id = g.top_id
      join public.conversations c on c.id = g.cv
      left join public.price_offers o on o.id = m.offer_id
     where g.top_id > coalesce((select l.last_id from private.push_last l where l.user_id = g.rcpt and l.conv = g.cv), 0)
       and exists (select 1 from private.push_subs s where s.user_id = g.rcpt and s.created_at < m.created_at)
     order by g.top_id
     limit 200
  loop
    insert into private.push_last (user_id, conv, last_id) values (r.rcpt, r.cv, r.top_id)
      on conflict (user_id, conv) do update set last_id = excluded.last_id;
    -- An older notification about the same chat still waiting is replaced by this one.
    delete from private.push_out q using private.push_subs s
     where q.sub_id = s.id and s.user_id = r.rcpt and q.kind = 'msg' and q.ref = r.cv::text;
    insert into private.push_out (sub_id, kind, ref, data)
      select s.id, 'msg', r.cv::text, jsonb_build_object('conv', r.cv, 'name', r.sender_name, 'body', left(r.body, 200),
               'act', r.offer_act, 'price', r.price, 'title', r.ad_title, 'n', r.n)
        from private.push_subs s where s.user_id = r.rcpt;
  end loop;

  -- 2. New ads: which saved searches do they match? (never my own ads, never ads older than the search)
  for a in
    select x.* from public.ads x
     where x.created_at > now() - interval '24 hours' and private.ad_live(x)
       and not exists (select 1 from private.ads_checked d where d.ad_id = x.id)
     order by x.created_at limit 200
  loop
    insert into private.ads_checked (ad_id) values (a.id) on conflict do nothing;
    insert into private.search_hits (search_id, ad_id)
      select s.id, a.id from private.searches s
       where s.user_id <> a.user_id and s.created_at < a.created_at and private.search_match(s.crit, a)
      on conflict do nothing;
  end loop;

  -- 3. One notification per search with new ads, at most once an hour. An ad that fits two of my searches
  --    is announced once.
  for r in
    select s.id as sid, s.user_id as uid, s.label from private.searches s
     where s.notify and (s.pushed_at is null or s.pushed_at < now() - interval '1 hour')
       and exists (select 1 from private.search_hits h where h.search_id = s.id and not h.pushed)
       and exists (select 1 from private.push_subs p where p.user_id = s.user_id)
     order by s.created_at, s.id limit 100
  loop
    -- Nothing from before the member's first device was switched on.
    since := greatest(now() - interval '24 hours', (select min(p.created_at) from private.push_subs p where p.user_id = r.uid));
    select count(*)::integer into cnt
      from private.search_hits h join public.ads x on x.id = h.ad_id
     where h.search_id = r.sid and not h.pushed and h.at > since and private.ad_live(x)
       and not exists (select 1 from private.search_hits h2 join private.searches s2 on s2.id = h2.search_id
                        where h2.ad_id = h.ad_id and h2.pushed and s2.user_id = r.uid);
    if cnt > 0 then
      select x.* into a
        from private.search_hits h join public.ads x on x.id = h.ad_id
       where h.search_id = r.sid and not h.pushed and h.at > since and private.ad_live(x)
         and not exists (select 1 from private.search_hits h2 join private.searches s2 on s2.id = h2.search_id
                          where h2.ad_id = h.ad_id and h2.pushed and s2.user_id = r.uid)
       order by x.created_at desc limit 1;
      insert into private.push_out (sub_id, kind, ref, data)
        select p.id, 'ads', r.sid::text, jsonb_build_object('search', r.sid, 'label', r.label, 'n', cnt, 'title', a.title, 'price', a.price)
          from private.push_subs p where p.user_id = r.uid;
      update private.searches set pushed_at = now() where searches.id = r.sid;
    end if;
    update private.search_hits set pushed = true where search_id = r.sid and not pushed;
  end loop;

  -- 4. Hand out. Dropped first: tried 3 times, too old, or a chat that was read meanwhile.
  delete from private.push_out q where q.next_at <= now() and (q.tries >= 3 or q.created_at < now() - interval '12 hours'
     or (q.kind = 'msg' and not exists (
           select 1 from public.messages m join private.push_subs s on s.id = q.sub_id
            where m.conversation_id = q.ref::uuid and m.sender_id <> s.user_id and m.read_at is null)));
  return query
  with pick as (
    select q.id from private.push_out q where q.next_at <= now()
     order by q.id limit least(greatest(coalesce(max_rows, 15), 0), 40)
  ), upd as (
    update private.push_out q set tries = q.tries + 1, next_at = now() + interval '2 minutes'
      from pick where q.id = pick.id
    returning q.id, q.sub_id, q.kind, q.data
  )
  select upd.id, upd.sub_id, s.endpoint, s.p256dh, s.auth, s.lang, upd.kind, upd.data
    from upd join private.push_subs s on s.id = upd.sub_id order by upd.id;
end $$;

-- ids: notifications the push service took (or refused for good). gone: devices that no longer exist.
create or replace function public.push_done(k text, ids bigint[], gone bigint[] default '{}') returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.key_ok(k) then raise exception 'push_key' using errcode = '42501'; end if;
  delete from private.push_out where id = any(ids);
  delete from private.push_subs where id = any(gone);
end $$;

-- Tidy-up (runs with the Worker, once an hour).
create or replace function public.push_tidy(k text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.key_ok(k) then raise exception 'push_key' using errcode = '42501'; end if;
  delete from private.search_hits where at < now() - interval '30 days';
  delete from private.ads_checked where at < now() - interval '3 days';
end $$;

revoke all on function public.push_identity(text, text, text)     from public;
revoke all on function public.push_jwt(text, text, text, bigint)  from public;
revoke all on function public.push_due(text, integer)             from public;
revoke all on function public.push_done(text, bigint[], bigint[]) from public;
revoke all on function public.push_tidy(text)                     from public;
-- The Worker calls with the website's public key, so "anon" may call them; without the secret key they refuse.
grant execute on function public.push_identity(text, text, text)     to anon;
grant execute on function public.push_jwt(text, text, text, bigint)  to anon;
grant execute on function public.push_due(text, integer)             to anon;
grant execute on function public.push_done(text, bigint[], bigint[]) to anon;
grant execute on function public.push_tidy(text)                     to anon;
revoke all on all functions in schema private from public, anon, authenticated;

select 'done' as result;
