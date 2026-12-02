-- Security hardening. Safe to re-run.
--
-- 1. Sender verification. The inbound pipeline records whether Postmark's SPF check passed for
--    the From domain. NULL means older mail, nothing known; false means do not trust the From line.
alter table public.threads  add column if not exists sender_verified boolean;
alter table public.messages add column if not exists sender_verified boolean;

-- 2. Reserved mailbox names. Nobody should be able to claim an address that looks official.
--    "not valid" applies the rule to new and changed rows only, so existing usernames can't
--    block this migration. Rename any offenders, then run:
--      alter table public.profiles validate constraint profiles_username_reserved;
alter table public.profiles drop constraint if exists profiles_username_reserved;
alter table public.profiles add constraint profiles_username_reserved
  check (
    username is null or lower(username) <> all (array[
      'admin','administrator','root','postmaster','abuse','hostmaster','webmaster','security',
      'support','help','helpdesk','billing','accounts','account','noreply','no-reply','donotreply',
      'mailer-daemon','mailroom','info','contact','sales','privacy','legal','ceo','staff','team',
      'status','api','www','mail','email','system','null','undefined'
    ])
  ) not valid;

-- Usernames that already break the rule (run this to see them):
--   select id, username from public.profiles
--   where lower(username) in ('admin','administrator','root','postmaster','abuse','support','help','noreply','no-reply');
