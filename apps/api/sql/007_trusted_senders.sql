-- Trusted senders. Safe to re-run.
--
-- A sender the user has marked safe ("Mark as safe" on a ticket). The exact address is stored, not
-- the whole domain, so trusting support@jumia.co.ke does not trust every address at jumia.co.ke
-- (and trusting a gmail.com address does not trust all of gmail.com).
-- Inbound mail from a trusted address is shown as verified unless its SPF check explicitly FAILED.
create table if not exists public.trusted_senders (
  user_id    uuid not null references auth.users (id) on delete cascade,
  email      text not null check (email = lower(email)),
  created_at timestamptz not null default now(),
  primary key (user_id, email)
);

-- Private table: the API uses the secret key, the browser never reads it.
alter table public.trusted_senders enable row level security;
