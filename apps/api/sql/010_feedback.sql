-- In-app feedback: every report is saved first, then sent to the support inbox and (for bugs and
-- UI/UX problems) opened as a GitHub issue. Saving first means nothing is lost if either step fails.
-- Safe to re-run. The API uses the secret key; RLS is on with no policies, so nobody else can read it.
create table if not exists public.feedback (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null references auth.users (id) on delete cascade,
  kind                text not null check (kind in ('bug', 'ux', 'idea', 'other')),
  message             text not null,
  context             jsonb not null default '{}'::jsonb,
  idempotency_key     text not null,
  email_status        text not null default 'pending' check (email_status in ('pending', 'sent', 'failed')),
  github_status       text not null default 'pending' check (github_status in ('pending', 'skipped', 'created', 'failed')),
  github_issue_number integer,
  last_error          text,
  created_at          timestamptz not null default now(),
  unique (user_id, idempotency_key)
);

create index if not exists feedback_user_recent on public.feedback (user_id, created_at desc);
create index if not exists feedback_needs_retry on public.feedback (created_at)
  where email_status <> 'sent' or github_status = 'failed';

alter table public.feedback enable row level security;
