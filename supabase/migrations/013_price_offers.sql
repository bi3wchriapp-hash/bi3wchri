-- 013 · Price offers in chat.
-- The buyer proposes a price for an ad. The other side can accept it, refuse it, answer with
-- another price (counter-offer), or refuse for good (no more offers from the other side in that chat).
-- They can go back and forth as often as they like, within daily limits that stop spam:
--   at most 20 offers per person per chat per 24 hours, and 60 per person in all chats per 24 hours.
--
-- Only the two people of the chat can see its offers. Nobody can write offers directly:
-- everything goes through the two functions below, which check who may do what.
-- Prices are stored in new ouguiya (MRU), like ad prices.
-- Each step also adds a message to the chat, so ticks, alerts and the unread badge work as for text.
-- Safe to run more than once.

create table if not exists public.price_offers (
  id              bigint generated always as identity primary key,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  from_id         uuid not null references auth.users(id) on delete cascade,
  to_id           uuid not null references auth.users(id) on delete cascade,
  price           bigint not null check (price between 1 and 100000000000),
  status          text not null default 'pending'
                  check (status in ('pending','accepted','refused','countered','closed','withdrawn')),
  reply_to        bigint references public.price_offers(id) on delete set null,
  created_at      timestamptz not null default now(),
  answered_at     timestamptz,
  check (from_id <> to_id)
);
create index if not exists price_offers_conv_idx on public.price_offers (conversation_id, id);
create index if not exists price_offers_from_idx on public.price_offers (from_id, created_at);
-- At most one offer waiting for an answer in a chat.
create unique index if not exists price_offers_one_pending on public.price_offers (conversation_id) where status = 'pending';

alter table public.price_offers enable row level security;
drop policy if exists "offers: participants read" on public.price_offers;
create policy "offers: participants read" on public.price_offers
  for select to authenticated using (auth.uid() in (from_id, to_id));
-- No insert, update or delete policy: only the functions below can write.
revoke all on public.price_offers from anon, authenticated;
-- Visitors who are not signed in get no rows (the policy above is for signed-in people only);
-- the grant only lets the app see that offers are switched on.
grant select on public.price_offers to anon, authenticated;

-- A chat message can carry an offer step: offer, counter, accept, refuse, close (refused for good), withdraw.
alter table public.messages add column if not exists offer_id  bigint references public.price_offers(id) on delete cascade;
alter table public.messages add column if not exists offer_act text;
do $$ begin
  alter table public.messages add constraint messages_offer_act_chk
    check (offer_act is null or offer_act in ('offer','counter','accept','refuse','close','withdraw'));
exception when duplicate_object then null; end $$;

-- People can't attach a fake offer to a normal message; only the functions below (run as the owner) can.
create or replace function public.msg_offer_guard() returns trigger
language plpgsql set search_path = public as $$
begin
  if current_user not in ('postgres','supabase_admin','service_role') then
    new.offer_id  := null;
    new.offer_act := null;
  end if;
  return new;
end $$;
drop trigger if exists msg_offer_guard on public.messages;
create trigger msg_offer_guard before insert on public.messages
  for each row execute function public.msg_offer_guard();

-- Short text kept in the message (shown by older versions of the app; the new app draws a card).
create or replace function public.offer_text(act text, p bigint) returns text
language sql immutable set search_path = public as $$
  select case act when 'offer' then '💰 ' when 'counter' then '💰 ↔ ' when 'accept' then '✅ '
                  when 'refuse' then '❌ ' when 'close' then '⛔ ' else '↩ ' end
         || replace(to_char(p, 'FM999,999,999,999'), ',', ' ') || ' MRU';
$$;

-- Internal checks shared by both functions. Raises an error with a short code the app translates.
create or replace function public.offer_checks(c public.conversations, me uuid, p bigint) returns void
language plpgsql security definer set search_path = public as $$
declare blocked boolean := false;
begin
  if p is null or p < 1 or p > 100000000000 then
    raise exception 'offer_price' using errcode = '22023';
  end if;
  if c.ad_id is null or not exists (select 1 from public.ads a where a.id = c.ad_id and a.status = 'active' and a.expires_at > now()) then
    raise exception 'offer_ad_gone' using errcode = '22023';
  end if;
  -- Blocking (migration 010_blocks), when it is installed.
  if to_regclass('public.blocks') is not null then
    execute 'select exists (select 1 from public.blocks where (blocker_id = $1 and blocked_id = $2) or (blocker_id = $2 and blocked_id = $1))'
      into blocked using c.buyer_id, c.seller_id;
    if blocked then raise exception 'offer_blocked' using errcode = '22023'; end if;
  end if;
  if (select count(*) from public.price_offers o
       where o.conversation_id = c.id and o.from_id = me and o.created_at > now() - interval '24 hours') >= 20 then
    raise exception 'offer_limit_chat' using errcode = 'P0001';
  end if;
  if (select count(*) from public.price_offers o
       where o.from_id = me and o.created_at > now() - interval '24 hours') >= 60 then
    raise exception 'offer_limit_day' using errcode = 'P0001';
  end if;
end $$;
revoke all on function public.offer_checks(public.conversations, uuid, bigint) from public, anon, authenticated;

-- Propose a price. conv = the chat, or null to start one about ad (the caller is then the buyer).
-- Returns the chat id.
create or replace function public.offer_make(conv uuid, ad uuid, price bigint, my_name text default '') returns uuid
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  c public.conversations;
  a public.ads;
  last public.price_offers;
  other uuid;
  nm text;
  oid bigint;
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if conv is null then
    select * into c from public.conversations where ad_id = ad and buyer_id = me;
    if not found then
      select * into a from public.ads where id = ad and status = 'active' and expires_at > now();
      if not found then raise exception 'offer_ad_gone' using errcode = '22023'; end if;
      if a.user_id = me then raise exception 'offer_own_ad' using errcode = '22023'; end if;
      select name into nm from public.profiles where id = me;
      nm := left(coalesce(nullif(btrim(my_name), ''), nm, ''), 40);
      insert into public.conversations (ad_id, ad_title, buyer_id, seller_id, buyer_name, seller_name)
      values (a.id, left(a.title, 80), me, a.user_id, nm, a.seller_name)
      on conflict (ad_id, buyer_id) do nothing;
      select * into c from public.conversations where ad_id = ad and buyer_id = me;
    end if;
  else
    select * into c from public.conversations where id = conv;
  end if;
  if c.id is null or me not in (c.buyer_id, c.seller_id) then
    raise exception 'offer_not_yours' using errcode = '42501';
  end if;
  -- One step at a time per chat.
  perform 1 from public.conversations where id = c.id for update;
  other := case when me = c.buyer_id then c.seller_id else c.buyer_id end;

  select * into last from public.price_offers where conversation_id = c.id order by id desc limit 1;
  if found then
    if last.status = 'pending' then raise exception 'offer_pending' using errcode = '22023'; end if;
    -- Refused for good: only the person who said that final no may start again.
    if last.status = 'closed' and last.from_id = me then raise exception 'offer_closed' using errcode = '22023'; end if;
  end if;
  perform public.offer_checks(c, me, price);

  insert into public.price_offers (conversation_id, from_id, to_id, price)
  values (c.id, me, other, price) returning id into oid;
  select name into nm from public.profiles where id = me;
  insert into public.messages (conversation_id, sender_id, sender_name, body, offer_id, offer_act)
  values (c.id, me, left(coalesce(nullif(btrim(my_name), ''), nm, ''), 40), public.offer_text('offer', price), oid, 'offer');
  return c.id;
end $$;

-- Answer the offer that is waiting: accept, refuse, close (refuse for good) or counter (with a new price).
-- The person who made it may withdraw it instead. Returns the chat id.
create or replace function public.offer_answer(offer bigint, act text, price bigint default null, my_name text default '') returns uuid
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  o public.price_offers;
  c public.conversations;
  nm text;
  oid bigint;
  shown bigint;
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if act not in ('accept','refuse','close','counter','withdraw') then raise exception 'offer_bad_act' using errcode = '22023'; end if;
  select * into o from public.price_offers where id = offer;
  if not found or me not in (o.from_id, o.to_id) then raise exception 'offer_not_yours' using errcode = '42501'; end if;
  select * into c from public.conversations where id = o.conversation_id for update;
  select * into o from public.price_offers where id = offer for update;
  if o.status <> 'pending' then raise exception 'offer_done' using errcode = '22023'; end if;
  if act = 'withdraw' then
    if me <> o.from_id then raise exception 'offer_not_yours' using errcode = '42501'; end if;
  elsif me <> o.to_id then
    raise exception 'offer_not_yours' using errcode = '42501';
  end if;

  if act = 'counter' then
    perform public.offer_checks(c, me, price);
  elsif act = 'accept' then
    -- Accepting needs the ad to still be there; refusing or withdrawing is always possible.
    if c.ad_id is null or not exists (select 1 from public.ads a where a.id = c.ad_id and a.status = 'active' and a.expires_at > now()) then
      raise exception 'offer_ad_gone' using errcode = '22023';
    end if;
  end if;

  update public.price_offers set
    status = case act when 'accept' then 'accepted' when 'refuse' then 'refused' when 'close' then 'closed'
                      when 'counter' then 'countered' else 'withdrawn' end,
    answered_at = now()
  where id = o.id;

  select name into nm from public.profiles where id = me;
  nm := left(coalesce(nullif(btrim(my_name), ''), nm, ''), 40);
  oid := o.id; shown := o.price;
  if act = 'counter' then
    insert into public.price_offers (conversation_id, from_id, to_id, price, reply_to)
    values (c.id, me, o.from_id, price, o.id) returning id into oid;
    shown := price;
  end if;
  insert into public.messages (conversation_id, sender_id, sender_name, body, offer_id, offer_act)
  values (c.id, me, nm, public.offer_text(act, shown), oid, act);
  return c.id;
end $$;

revoke all on function public.offer_make(uuid, uuid, bigint, text)   from public, anon;
revoke all on function public.offer_answer(bigint, text, bigint, text) from public, anon;
grant execute on function public.offer_make(uuid, uuid, bigint, text)   to authenticated;
grant execute on function public.offer_answer(bigint, text, bigint, text) to authenticated;
