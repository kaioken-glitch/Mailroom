-- Reply routing and send limits. Safe to re-run.
--
-- 1. Reply-To. Many helpdesks (Zendesk, Freshdesk) send from a no-reply address and expect answers at the
--    Reply-To address. The inbound pipeline now keeps it on each message, and keeps the address a reply
--    should go to on the thread (always the latest inbound mail's). Older threads have NULL here, and the
--    API falls back to threads.sender_email, which is what it always used.
alter table public.messages add column if not exists reply_to text;
alter table public.threads  add column if not exists reply_address text;

-- 2. Send limits. Replies and brand-new emails are counted separately, per user, over a rolling day.
alter table public.outbound_requests add column if not exists kind text not null default 'reply';
alter table public.outbound_requests drop constraint if exists outbound_requests_kind_check;
alter table public.outbound_requests add constraint outbound_requests_kind_check check (kind in ('reply','compose'));
create index if not exists outbound_requests_user_recent
  on public.outbound_requests (user_id, kind, created_at desc);
