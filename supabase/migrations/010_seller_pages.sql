-- 010 · Public seller pages and "find a person" (December 2026)
-- Run once in Supabase: SQL Editor > New query > paste this whole file > Run.
-- Safe to run more than once.
--
-- Profiles stay private (phone numbers are never shown here). These two functions only give out:
-- name, city, quarter, "member since" and how many ads are online.
--  * seller_card(id): the top of a person's page, opened from a link like soukmr.com/#/u/<id>.
--  * search_people(text): people whose name matches, but ONLY people with at least one ad online.
--    People who only buy (no ads) can't be found by name.

create or replace function public.seller_card(uid uuid)
returns table (id uuid, name text, city text, sec text, since timestamptz, ads integer)
language sql stable security definer set search_path = public as $$
  select p.id, p.name, p.city, p.sec, p.created_at,
         (select count(*)::int from public.ads a
           where a.user_id = p.id and a.status = 'active' and a.expires_at > now())
    from public.profiles p
   where p.id = uid
$$;

create or replace function public.search_people(q text)
returns table (id uuid, name text, city text, ads integer, avg numeric, n integer)
language sql stable security definer set search_path = public as $$
  with s as (
    select '%' || replace(replace(replace(left(trim(coalesce(q, '')), 40), '\', '\\'), '%', '\%'), '_', '\_') || '%' as pat,
           char_length(trim(coalesce(q, ''))) as len
  )
  select p.id, p.name, p.city, c.ads, coalesce(r.avg, 0), coalesce(r.n, 0)
    from s, public.profiles p
    join lateral (select count(*)::int as ads from public.ads a
                   where a.user_id = p.id and a.status = 'active' and a.expires_at > now()) c on c.ads > 0
    left join public.user_ratings r on r.user_id = p.id
   where s.len >= 2
     and (p.name ilike s.pat
          or exists (select 1 from public.ads a where a.user_id = p.id and a.status = 'active'
                       and a.expires_at > now() and a.seller_name ilike s.pat))
   order by (p.name ilike s.pat) desc, c.ads desc, p.name
   limit 20
$$;

revoke all on function public.seller_card(uuid)  from public;
revoke all on function public.search_people(text) from public;
grant execute on function public.seller_card(uuid)  to anon, authenticated;
grant execute on function public.search_people(text) to anon, authenticated;
