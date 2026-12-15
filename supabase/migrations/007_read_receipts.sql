-- 007 · Read receipts in chat: sent (1 tick), delivered (2 ticks), seen (2 coloured ticks).
-- delivered_at: the other person's app received the message.
-- read_at:      the other person opened the conversation and saw it.
-- Only the person who RECEIVED a message can mark it delivered or seen, and only through
-- the two functions below. Nobody can change a message's text, sender or time.
-- Safe to run more than once.

alter table public.messages add column if not exists delivered_at timestamptz;
alter table public.messages add column if not exists read_at      timestamptz;

-- A sender can't fake the ticks when sending.
create or replace function public.msg_receipts_clear() returns trigger
language plpgsql set search_path = public as $$
begin
  new.delivered_at := null;
  new.read_at      := null;
  return new;
end $$;
drop trigger if exists msg_receipts_clear on public.messages;
create trigger msg_receipts_clear before insert on public.messages
  for each row execute function public.msg_receipts_clear();

-- My app received my new messages (all my conversations).
create or replace function public.mark_delivered() returns integer
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if auth.uid() is null then return 0; end if;
  update public.messages m set delivered_at = now()
    from public.conversations c
   where c.id = m.conversation_id
     and auth.uid() in (c.buyer_id, c.seller_id)
     and m.sender_id <> auth.uid()
     and m.delivered_at is null;
  get diagnostics n = row_count;
  return n;
end $$;

-- I opened this conversation and saw the messages sent to me.
create or replace function public.mark_read(conv uuid) returns integer
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if auth.uid() is null then return 0; end if;
  update public.messages m set read_at = now(), delivered_at = coalesce(m.delivered_at, now())
    from public.conversations c
   where c.id = conv
     and m.conversation_id = c.id
     and auth.uid() in (c.buyer_id, c.seller_id)
     and m.sender_id <> auth.uid()
     and m.read_at is null;
  get diagnostics n = row_count;
  return n;
end $$;

revoke all on function public.mark_delivered()  from public, anon;
revoke all on function public.mark_read(uuid)   from public, anon;
grant execute on function public.mark_delivered() to authenticated;
grant execute on function public.mark_read(uuid)  to authenticated;

-- Fast lookup of messages that still need a tick update.
create index if not exists messages_unread_idx on public.messages (conversation_id) where read_at is null;
