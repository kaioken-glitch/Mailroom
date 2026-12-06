-- Speed. Safe to re-run.
--
-- 1. thread_counts(): all the home-screen badge numbers in ONE query. The API used to send six.
--    Only the API (service role) may call it, so one user can never ask for another user's numbers.
create or replace function public.thread_counts(p_user uuid)
returns jsonb
language sql
stable
as $$
  select jsonb_build_object(
    'open',        count(*) filter (where category = 'support' and status = 'open'),
    'awaitingYou', count(*) filter (where category = 'support' and status = 'open' and awaiting = 'you'),
    'update',      count(*) filter (where category = 'update'),
    'promo',       count(*) filter (where category = 'promo'),
    'security',    count(*) filter (where category = 'security'),
    'unread',      (select count(*) from public.messages m
                    where m.user_id = p_user and m.direction = 'inbound' and m.read_at is null)
  )
  from public.threads t
  where t.user_id = p_user;
$$;

do $$
begin
  revoke all on function public.thread_counts(uuid) from public;
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on function public.thread_counts(uuid) from anon;
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on function public.thread_counts(uuid) from authenticated;
  end if;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.thread_counts(uuid) to service_role;
  end if;
end $$;

-- 2. Indexes for what the inbox asks all day: "this user's threads by category/status" and "my unread mail".
create index if not exists threads_user_category_status on public.threads (user_id, category, status);
create index if not exists messages_unread_idx on public.messages (user_id)
  where direction = 'inbound' and read_at is null;
