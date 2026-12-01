-- Core mail tables. The reply code already depends on profiles, threads,
-- messages and outbound_requests; the inbound pipeline adds the rest.
-- Written to be re-runnable: if a table already exists in your project, the
-- "add column if not exists" lines bring it up to this shape. Diff against your
-- live schema once before running it.

create extension if not exists pgcrypto;

-- profiles --------------------------------------------------------------
create table if not exists public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  username   text,
  created_at timestamptz not null default now()
);
alter table public.profiles add column if not exists username text;
create unique index if not exists profiles_username_key on public.profiles (lower(username));
-- Mail local part: a-z 0-9 . _ -  (no "+", which separates the reply token).
alter table public.profiles drop constraint if exists profiles_username_format;
alter table public.profiles add constraint profiles_username_format
  check (username is null or username ~ '^[a-z0-9][a-z0-9._-]{2,29}$');

-- companies: shared directory, matched by sender domain ------------------
create table if not exists public.companies (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  domain     text not null unique check (domain = lower(domain)),
  created_at timestamptz not null default now()
);

-- threads ---------------------------------------------------------------
create table if not exists public.threads (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references auth.users (id) on delete cascade,
  company_id         uuid references public.companies (id),
  subject            text not null default '(no subject)',
  normalized_subject text not null default '',
  sender_email       text not null,
  sender_name        text,
  sender_domain      text not null default '',
  reply_token        text not null unique default encode(gen_random_bytes(6), 'hex'),
  category           text not null default 'update' check (category in ('support','update','promo','security')),
  status             text not null default 'open' check (status in ('open','update','resolved')),
  awaiting           text check (awaiting in ('you','company')),
  last_message_at    timestamptz not null default now(),
  created_at         timestamptz not null default now()
);
alter table public.threads add column if not exists company_id uuid references public.companies (id);
alter table public.threads add column if not exists normalized_subject text not null default '';
alter table public.threads add column if not exists sender_domain text not null default '';
alter table public.threads add column if not exists category text not null default 'update';
alter table public.threads add column if not exists status text not null default 'open';
alter table public.threads add column if not exists awaiting text;
alter table public.threads add column if not exists last_message_at timestamptz not null default now();
create index if not exists threads_user_recent on public.threads (user_id, last_message_at desc);
create index if not exists threads_match on public.threads (user_id, sender_domain, normalized_subject);

-- messages --------------------------------------------------------------
create table if not exists public.messages (
  id                  uuid primary key default gen_random_uuid(),
  thread_id           uuid not null references public.threads (id) on delete cascade,
  user_id             uuid not null references auth.users (id) on delete cascade,
  direction           text not null check (direction in ('inbound','outbound')),
  category            text check (category in ('support','update','promo','security')),
  from_email          text,
  from_name           text,
  subject             text,
  body_text           text not null default '',
  preview             text,
  provider_message_id text,
  message_id_header   text,
  in_reply_to         text,
  references_header   text,
  attachments         jsonb not null default '[]'::jsonb,
  read_at             timestamptz,
  created_at          timestamptz not null default now()
);
alter table public.messages add column if not exists category text;
alter table public.messages add column if not exists from_email text;
alter table public.messages add column if not exists from_name text;
alter table public.messages add column if not exists subject text;
alter table public.messages add column if not exists preview text;
alter table public.messages add column if not exists message_id_header text;
alter table public.messages add column if not exists attachments jsonb not null default '[]'::jsonb;
alter table public.messages add column if not exists read_at timestamptz;
-- Postmark retries a webhook until it gets a 200. This makes a retry harmless.
create unique index if not exists messages_provider_id_key
  on public.messages (user_id, provider_message_id) where provider_message_id is not null;
create index if not exists messages_thread_created on public.messages (thread_id, created_at);
create index if not exists messages_header_lookup on public.messages (user_id, message_id_header)
  where message_id_header is not null;

-- outbound_requests (idempotent reply sends) -----------------------------
create table if not exists public.outbound_requests (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null references auth.users (id) on delete cascade,
  thread_id           uuid not null references public.threads (id) on delete cascade,
  idempotency_key     text not null,
  body_hash           text not null,
  status              text not null default 'pending'
                      check (status in ('pending','sent','failed','unknown','cancelled','duplicate')),
  provider_message_id text,
  error               text,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  unique (user_id, idempotency_key)
);

-- RLS. The API uses the secret key (bypasses RLS); these policies are for the
-- browser reading with the user's own token once the UI leaves the mock data.
alter table public.profiles          enable row level security;
alter table public.companies         enable row level security;
alter table public.threads           enable row level security;
alter table public.messages          enable row level security;
alter table public.outbound_requests enable row level security; -- private, no policy

drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles for select to authenticated using (id = auth.uid());
drop policy if exists companies_select_all on public.companies;
create policy companies_select_all on public.companies for select to authenticated using (true);
drop policy if exists threads_select_own on public.threads;
create policy threads_select_own on public.threads for select to authenticated using (user_id = auth.uid());
drop policy if exists messages_select_own on public.messages;
create policy messages_select_own on public.messages for select to authenticated using (user_id = auth.uid());
