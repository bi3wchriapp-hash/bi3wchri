-- 010: Block a user (needed by Apple guideline 1.2 for apps with user posts and chat).
-- A person can block another account: the app hides that account's ads and conversations,
-- and the database refuses new conversations and messages between the two, in both directions.
-- Safe to run more than once.

create table if not exists public.blocks (
  blocker_id   uuid not null default auth.uid() references auth.users(id) on delete cascade,
  blocked_id   uuid not null references auth.users(id) on delete cascade,
  blocked_name text not null default '' check (char_length(blocked_name) <= 60),
  created_at   timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
alter table public.blocks enable row level security;

drop policy if exists "blocks: read own" on public.blocks;
create policy "blocks: read own" on public.blocks
  for select to authenticated using (blocker_id = auth.uid());
drop policy if exists "blocks: add own" on public.blocks;
create policy "blocks: add own" on public.blocks
  for insert to authenticated with check (blocker_id = auth.uid());
drop policy if exists "blocks: remove own" on public.blocks;
create policy "blocks: remove own" on public.blocks
  for delete to authenticated using (blocker_id = auth.uid());

grant select, insert, delete on public.blocks to authenticated;

-- True when I blocked this person or this person blocked me.
-- It only ever answers about the signed-in account, so nobody can probe other people's blocks.
create or replace function public.blocked_with(other uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.blocks
                 where (blocker_id = auth.uid() and blocked_id = other)
                    or (blocker_id = other and blocked_id = auth.uid()));
$$;
revoke all on function public.blocked_with(uuid) from public, anon;
grant execute on function public.blocked_with(uuid) to authenticated;

-- No new conversation with someone you blocked or who blocked you.
drop policy if exists "conv: buyer creates" on public.conversations;
create policy "conv: buyer creates" on public.conversations
  for insert to authenticated with check (
    buyer_id = auth.uid()
    and exists (select 1 from public.ads a where a.id = ad_id and a.user_id = seller_id)
    and not public.blocked_with(seller_id)
  );

-- No new message in a conversation when either side blocked the other.
drop policy if exists "msg: participants send" on public.messages;
create policy "msg: participants send" on public.messages
  for insert to authenticated with check (
    sender_id = auth.uid()
    and exists (select 1 from public.conversations c
                where c.id = conversation_id and auth.uid() in (c.buyer_id, c.seller_id)
                  and not public.blocked_with(case when c.buyer_id = auth.uid() then c.seller_id else c.buyer_id end))
  );
