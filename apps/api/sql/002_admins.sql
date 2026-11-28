-- Who may use /admin. Rows are added by hand in the Supabase SQL editor:
--   insert into public.admins (user_id) select id from auth.users where email = 'you@example.com';
create table if not exists public.admins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

-- Private: no policies, so only the API's secret key can read it.
alter table public.admins enable row level security;
