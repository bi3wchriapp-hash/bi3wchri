-- SoukMR · security hardening (December 2026)
-- Run once in Supabase: SQL Editor > New query > paste this whole file > Run.
-- Safe to re-run.
--
-- What it does:
--  1. Nobody can fake the date, expiry or report count of a new ad (ads stayed on top / forever).
--  2. Ad photos must be the poster's own uploads.
--  3. Chat names and ad titles come from the database, so nobody can pretend to be someone else.
--  4. Spam limits: ads, new chats, messages and reports per person.
--  5. Size limits on fields that had none.
--  6. Internal trigger functions can no longer be called from the internet.
-- Moderation done by you in the dashboard (runs as "postgres") is not limited by any of this.

-- ───────── helper: is this the dashboard / server rather than an app user? ─────────
create or replace function public.is_admin_role() returns boolean
language sql stable set search_path = public as $$
  select current_user in ('postgres','service_role','supabase_admin')
$$;

-- ───────── 1 + 2 + 4: ads ─────────
create or replace function public.ads_guard() returns trigger
language plpgsql set search_path = public as $$
declare p text;
begin
  if public.is_admin_role() then return new; end if;

  if tg_op = 'INSERT' then
    new.user_id      := auth.uid();
    new.status       := 'active';
    new.report_count := 0;
    new.created_at   := now();
    new.updated_at   := null;
    new.expires_at   := now() + interval '60 days';
    if (select count(*) from public.ads where user_id = new.user_id and created_at > now() - interval '1 day') >= 20 then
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

  foreach p in array new.photos loop
    if p not like new.user_id::text || '/%' or p like '%..%' or char_length(p) > 120 then
      raise exception 'Invalid photo' using errcode = '22023';
    end if;
  end loop;
  return new;
end $$;
drop trigger if exists ads_guard on public.ads;
create trigger ads_guard before insert or update on public.ads
  for each row execute function public.ads_guard();

-- ───────── 5: size limits ─────────
alter table public.ads drop constraint if exists ads_city_len;
alter table public.ads add constraint ads_city_len check (char_length(city) between 1 and 40);
alter table public.ads drop constraint if exists ads_sec_len;
alter table public.ads add constraint ads_sec_len check (char_length(sec) <= 60);
alter table public.ads drop constraint if exists ads_cc_check;
alter table public.ads add constraint ads_cc_check check (cc in ('222','221','212','213','216','33','49','34','1'));
alter table public.ads drop constraint if exists ads_extra_size;
alter table public.ads add constraint ads_extra_size check (jsonb_typeof(extra) = 'object' and pg_column_size(extra) <= 2000);
alter table public.profiles drop constraint if exists profiles_city_len;
alter table public.profiles add constraint profiles_city_len check (char_length(city) <= 40);
alter table public.profiles drop constraint if exists profiles_sec_len;
alter table public.profiles add constraint profiles_sec_len check (char_length(sec) <= 60);

-- ───────── 3 + 4: chats ─────────
create or replace function public.conv_guard() returns trigger
language plpgsql set search_path = public as $$
begin
  if public.is_admin_role() then return new; end if;
  new.buyer_id   := auth.uid();
  new.created_at := now();
  select coalesce(a.title, ''), coalesce(a.seller_name, '') into new.ad_title, new.seller_name from public.ads a where a.id = new.ad_id;
  new.buyer_name := coalesce((select name from public.profiles where id = auth.uid()), '');
  if (select count(*) from public.conversations where buyer_id = new.buyer_id and created_at > now() - interval '1 hour') >= 30 then
    raise exception 'Too many new chats, try again later' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists conv_guard on public.conversations;
create trigger conv_guard before insert on public.conversations
  for each row execute function public.conv_guard();

create or replace function public.msg_guard() returns trigger
language plpgsql set search_path = public as $$
begin
  if public.is_admin_role() then return new; end if;
  new.sender_id   := auth.uid();
  new.created_at  := now();
  new.sender_name := coalesce((select name from public.profiles where id = auth.uid()), '');
  if (select count(*) from public.messages where sender_id = new.sender_id and created_at > now() - interval '1 minute') >= 20
     or (select count(*) from public.messages where sender_id = new.sender_id and created_at > now() - interval '1 day') >= 500 then
    raise exception 'Too many messages, slow down' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists msg_guard on public.messages;
create trigger msg_guard before insert on public.messages
  for each row execute function public.msg_guard();

-- ───────── 4: reports (people can't read reports, so this check runs as owner) ─────────
create or replace function public.report_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.is_admin_role() and auth.uid() is null then return new; end if;
  new.reporter_id := auth.uid();
  new.created_at  := now();
  if (select count(*) from public.reports where reporter_id = new.reporter_id and created_at > now() - interval '1 day') >= 20 then
    raise exception 'Too many reports today' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists report_guard on public.reports;
create trigger report_guard before insert on public.reports
  for each row execute function public.report_guard();

-- ───────── 6: internal functions are not callable from the API ─────────
revoke execute on function public.on_report()     from public, anon, authenticated;
revoke execute on function public.report_guard()  from public, anon, authenticated;
revoke execute on function public.ads_guard()     from public, anon, authenticated;
revoke execute on function public.conv_guard()    from public, anon, authenticated;
revoke execute on function public.msg_guard()     from public, anon, authenticated;
revoke execute on function public.is_admin_role() from public, anon;
grant  execute on function public.is_admin_role() to authenticated;

-- ───────── Moderation helper: list reported ads (dashboard only) ─────────
-- In SQL Editor run:  select * from public.reported_ads;
-- To hide an ad:      update public.ads set status = 'hidden' where id = '<ad id>';
-- To show it again:   update public.ads set status = 'active' where id = '<ad id>';
create or replace view public.reported_ads with (security_invoker = true) as
  select a.id, a.title, a.status, a.report_count, a.seller_name, a.cc, a.phone, a.created_at,
         string_agg(r.reason || coalesce(nullif(': ' || r.note, ': '), ''), ' | ' order by r.created_at) as reasons
    from public.ads a join public.reports r on r.ad_id = a.id
   group by a.id
   order by a.report_count desc, a.created_at desc;
revoke all on public.reported_ads from anon, authenticated;
