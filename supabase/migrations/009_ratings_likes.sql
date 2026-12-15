-- 009 · Star ratings for people and likes for ads (December 2026)
-- Run once in Supabase: SQL Editor > New query > paste this whole file > Run.
-- Safe to run more than once.
--
-- Likes
--  * A signed-in person can like any ad except their own. One like per person per ad.
--  * Everybody sees how many likes an ad has (ads.like_count). Nobody sees WHO liked it.
--  * The count is kept by the database, so nobody can fake it.
--
-- Stars (1 to 5)
--  * You can rate someone only after a real chat with them: you both wrote at least one message
--    in the same conversation. No rating yourself. One rating per pair; you can change or remove it.
--  * Everybody sees a person's average and number of ratings (table user_ratings).
--    Nobody sees who gave which stars; you only see the stars you gave.
--  * Spam limits: 300 likes and 30 new ratings per person per day.

-- ───────────────────────── Likes ─────────────────────────
alter table public.ads add column if not exists like_count integer not null default 0;

create table if not exists public.ad_likes (
  ad_id      uuid not null references public.ads(id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (ad_id, user_id)
);
create index if not exists ad_likes_user_idx on public.ad_likes (user_id, created_at desc);
alter table public.ad_likes enable row level security;

drop policy if exists "likes: read own" on public.ad_likes;
create policy "likes: read own" on public.ad_likes
  for select to authenticated using (user_id = auth.uid());
drop policy if exists "likes: add own" on public.ad_likes;
create policy "likes: add own" on public.ad_likes
  for insert to authenticated with check (
    user_id = auth.uid()
    and exists (select 1 from public.ads a where a.id = ad_id and a.user_id <> auth.uid())
  );
drop policy if exists "likes: remove own" on public.ad_likes;
create policy "likes: remove own" on public.ad_likes
  for delete to authenticated using (user_id = auth.uid());

create or replace function public.like_guard() returns trigger
language plpgsql set search_path = public as $$
begin
  if public.is_admin_role() then return new; end if;
  new.user_id    := auth.uid();
  new.created_at := now();
  if (select count(*) from public.ad_likes where user_id = new.user_id and created_at > now() - interval '1 day') >= 300 then
    raise exception 'Too many likes today' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists like_guard on public.ad_likes;
create trigger like_guard before insert on public.ad_likes
  for each row execute function public.like_guard();

-- Keep ads.like_count right (runs as owner, so it may write the counter).
create or replace function public.on_like() returns trigger
language plpgsql security definer set search_path = public as $$
declare a uuid := coalesce(new.ad_id, old.ad_id);
begin
  update public.ads set like_count = (select count(*) from public.ad_likes where ad_id = a) where id = a;
  return null;
end $$;
drop trigger if exists on_like on public.ad_likes;
create trigger on_like after insert or delete on public.ad_likes
  for each row execute function public.on_like();

-- Ad owners can't set their own like count (new ads start at 0, edits keep the count).
create or replace function public.ads_like_guard() returns trigger
language plpgsql set search_path = public as $$
begin
  if public.is_admin_role() then return new; end if;
  if tg_op = 'INSERT' then new.like_count := 0; else new.like_count := old.like_count; end if;
  return new;
end $$;
drop trigger if exists ads_like_guard on public.ads;
create trigger ads_like_guard before insert or update on public.ads
  for each row execute function public.ads_like_guard();

-- ───────────────────────── Star ratings ─────────────────────────
create table if not exists public.ratings (
  user_id    uuid not null references auth.users(id) on delete cascade,              -- the person who is rated
  rater_id   uuid not null default auth.uid() references auth.users(id) on delete cascade,
  stars      smallint not null check (stars between 1 and 5),
  created_at timestamptz not null default now(),
  updated_at timestamptz,
  primary key (user_id, rater_id),
  check (user_id <> rater_id)
);
create index if not exists ratings_rater_idx on public.ratings (rater_id, created_at desc);
alter table public.ratings enable row level security;

-- Did the signed-in person really chat with this person? (both wrote in the same conversation)
create or replace function public.can_rate(target uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and target is not null and target <> auth.uid() and exists (
    select 1 from public.conversations c
     where ((c.buyer_id = auth.uid() and c.seller_id = target) or (c.seller_id = auth.uid() and c.buyer_id = target))
       and exists (select 1 from public.messages m where m.conversation_id = c.id and m.sender_id = auth.uid())
       and exists (select 1 from public.messages m where m.conversation_id = c.id and m.sender_id = target)
  )
$$;
revoke all on function public.can_rate(uuid) from public, anon;
grant execute on function public.can_rate(uuid) to authenticated;

drop policy if exists "ratings: read own" on public.ratings;
create policy "ratings: read own" on public.ratings
  for select to authenticated using (rater_id = auth.uid());
drop policy if exists "ratings: add after chat" on public.ratings;
create policy "ratings: add after chat" on public.ratings
  for insert to authenticated with check (rater_id = auth.uid() and public.can_rate(user_id));
drop policy if exists "ratings: change own" on public.ratings;
create policy "ratings: change own" on public.ratings
  for update to authenticated using (rater_id = auth.uid()) with check (rater_id = auth.uid() and public.can_rate(user_id));
drop policy if exists "ratings: remove own" on public.ratings;
create policy "ratings: remove own" on public.ratings
  for delete to authenticated using (rater_id = auth.uid());

create or replace function public.rating_guard() returns trigger
language plpgsql set search_path = public as $$
begin
  if public.is_admin_role() then return new; end if;
  if tg_op = 'INSERT' then
    new.rater_id   := auth.uid();
    new.created_at := now();
    new.updated_at := null;
    if (select count(*) from public.ratings where rater_id = new.rater_id and created_at > now() - interval '1 day') >= 30 then
      raise exception 'Too many ratings today' using errcode = 'P0001';
    end if;
  else
    new.user_id    := old.user_id;
    new.rater_id   := old.rater_id;
    new.created_at := old.created_at;
    new.updated_at := now();
  end if;
  return new;
end $$;
drop trigger if exists rating_guard on public.ratings;
create trigger rating_guard before insert or update on public.ratings
  for each row execute function public.rating_guard();

-- Public summary: average and number of ratings per person. Kept by the database only.
-- (No link to auth.users on purpose: deleting an account must never fail because of it.)
create table if not exists public.user_ratings (
  user_id uuid primary key,
  total   integer not null default 0,
  n       integer not null default 0,
  avg     numeric(2,1) generated always as (case when n > 0 then round(total::numeric / n, 1) else 0 end) stored
);
alter table public.user_ratings enable row level security;
drop policy if exists "user_ratings: public read" on public.user_ratings;
create policy "user_ratings: public read" on public.user_ratings for select using (true);

create or replace function public.on_rating() returns trigger
language plpgsql security definer set search_path = public as $$
declare u uuid := coalesce(new.user_id, old.user_id); t integer; c integer;
begin
  select coalesce(sum(stars), 0), count(*) into t, c from public.ratings where user_id = u;
  if c = 0 then
    delete from public.user_ratings where user_id = u;
  else
    insert into public.user_ratings (user_id, total, n) values (u, t, c)
      on conflict (user_id) do update set total = excluded.total, n = excluded.n;
  end if;
  return null;
end $$;
drop trigger if exists on_rating on public.ratings;
create trigger on_rating after insert or update or delete on public.ratings
  for each row execute function public.on_rating();

-- ───────────────────────── Access ─────────────────────────
grant select, insert, delete on public.ad_likes to authenticated;
grant select, insert, update, delete on public.ratings to authenticated;
grant select on public.user_ratings to anon, authenticated;

revoke execute on function public.like_guard()     from public, anon, authenticated;
revoke execute on function public.on_like()        from public, anon, authenticated;
revoke execute on function public.ads_like_guard() from public, anon, authenticated;
revoke execute on function public.rating_guard()   from public, anon, authenticated;
revoke execute on function public.on_rating()      from public, anon, authenticated;
