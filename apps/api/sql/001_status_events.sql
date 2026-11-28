-- Status capture: the API writes one row a minute plus boot/shutdown events.
-- Downtime is never written by the API (it can't, it's down). It is read out
-- of the gaps between rows, so nothing has to be running during an outage.

create table if not exists public.status_events (
  id        bigint generated always as identity primary key,
  at        timestamptz not null default now(),
  kind      text        not null check (kind in ('heartbeat', 'boot', 'shutdown')),
  instance  text
);
create index if not exists status_events_at_idx on public.status_events (at desc);

-- The raw table is private. Only the API (secret key, bypasses RLS) touches it.
alter table public.status_events enable row level security;

-- Tuning, kept in one place:
--   a gap longer than 150 s (2.5 missed heartbeats) is downtime
--   a clean shutdown followed by a boot is a restart; over 10 min it is idle (free-plan sleep)
--   only 'outage' counts against uptime; restart and idle do not

create or replace view public.status_gaps as
with ordered as (
  select
    at, kind,
    lag(at)   over w as prev_at,
    lag(kind) over w as prev_kind
  from public.status_events
  window w as (order by at, id)
),
closed as (
  select
    prev_at as started_at,
    at      as ended_at,
    case
      when prev_kind = 'shutdown' and kind = 'boot' then
        case when at - prev_at > interval '10 minutes' then 'idle' else 'restart' end
      else 'outage'
    end as label,
    false as ongoing
  from ordered
  where prev_at is not null
    and at > prev_at
    and (at - prev_at > interval '150 seconds' or (prev_kind = 'shutdown' and kind = 'boot'))
),
latest as (
  select at, kind from public.status_events order by at desc, id desc limit 1
),
open_gap as (
  select
    at  as started_at,
    now() as ended_at,
    case
      when kind = 'shutdown' then
        case when now() - at > interval '10 minutes' then 'idle' else 'restart' end
      else 'outage'
    end as label,
    true as ongoing
  from latest
  where kind = 'shutdown' or now() - at > interval '150 seconds'
)
select started_at, ended_at, label, ongoing,
       (label = 'outage') as counts_as_downtime,
       extract(epoch from (ended_at - started_at))::bigint as duration_seconds
from (select * from closed union all select * from open_gap) g;

-- One row, for the badge at the top of the public page.
create or replace view public.status_current as
select
  case
    when l.at is null then 'unknown'
    when l.kind = 'shutdown' then
      case when now() - l.at > interval '10 minutes' then 'idle' else 'restarting' end
    when now() - l.at > interval '150 seconds' then 'outage'
    else 'operational'
  end as state,
  l.at as last_event_at
from (select 1) one
left join lateral (select at, kind from public.status_events order by at desc, id desc limit 1) l on true;

-- One row per UTC day for the last 90 days, for the bar and the percentages.
-- Days (or the part of a day) before the first recorded event have no data.
create or replace view public.status_daily as
with first_event as (
  select min(at) as at from public.status_events
),
days as (
  select
    (d at time zone 'utc') as day_start
  from generate_series(
    date_trunc('day', now() at time zone 'utc') - interval '89 days',
    date_trunc('day', now() at time zone 'utc'),
    interval '1 day'
  ) as d
),
windows as (
  select
    day_start,
    -- greatest() skips nulls, so say explicitly that an empty table means no data.
    case when (select at from first_event) is null then null
         else greatest(day_start, (select at from first_event)) end as obs_start,
    least(day_start + interval '1 day', now())         as obs_end
  from days
)
select
  (w.day_start at time zone 'utc')::date as day,
  case when w.obs_start is null or w.obs_end <= w.obs_start then 0
       else extract(epoch from (w.obs_end - w.obs_start))::bigint end as observed_seconds,
  coalesce(down.seconds, 0)::bigint as downtime_seconds,
  coalesce(down.outages, 0)::int    as outages,
  coalesce(other.incidents, 0)::int as other_incidents,
  case when w.obs_start is null or w.obs_end <= w.obs_start then null
       else round(100 * (1 - coalesce(down.seconds, 0) / extract(epoch from (w.obs_end - w.obs_start))), 2)
  end as uptime_pct
from windows w
left join lateral (
  select
    sum(extract(epoch from (least(g.ended_at, w.obs_end) - greatest(g.started_at, w.obs_start)))) as seconds,
    count(*) as outages
  from public.status_gaps g
  where g.counts_as_downtime
    and g.started_at < w.obs_end and g.ended_at > w.obs_start
) down on true
left join lateral (
  select count(*) as incidents
  from public.status_gaps g
  where not g.counts_as_downtime
    and g.started_at < w.day_start + interval '1 day' and g.ended_at > w.day_start
) other on true
order by 1;

-- 30 and 90 day uptime, one row.
create or replace view public.status_uptime as
select
  case when sum(observed_seconds) filter (where day > (now() at time zone 'utc')::date - 30) > 0
    then round(100 * (1 - sum(downtime_seconds) filter (where day > (now() at time zone 'utc')::date - 30)::numeric
                          / sum(observed_seconds) filter (where day > (now() at time zone 'utc')::date - 30)), 2)
  end as uptime_30d,
  case when sum(observed_seconds) > 0
    then round(100 * (1 - sum(downtime_seconds)::numeric / sum(observed_seconds)), 2)
  end as uptime_90d
from public.status_daily;

-- Past incidents, newest first. Timestamps and a plain label only, nothing about users.
create or replace view public.status_incidents as
select started_at, ended_at, label, ongoing, duration_seconds
from public.status_gaps
where ended_at > now() - interval '90 days'
order by started_at desc;

-- Public read access goes through the summary views only.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on public.status_events, public.status_gaps from anon, authenticated;
    grant select on public.status_current, public.status_daily,
                    public.status_uptime, public.status_incidents to anon, authenticated;
  end if;
end $$;
