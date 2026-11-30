-- Remembers whether an outage email has already gone out, so a long outage
-- sends one "down" email and one "recovered" email, not one every 5 minutes.
-- Written only by scripts/status-alert.mjs (secret key, bypasses RLS).

create table if not exists public.status_alert_state (
  id               int primary key default 1 check (id = 1),
  is_open          boolean not null default false,
  opened_at        timestamptz,
  last_notified_at timestamptz
);
insert into public.status_alert_state (id) values (1) on conflict do nothing;

alter table public.status_alert_state enable row level security;