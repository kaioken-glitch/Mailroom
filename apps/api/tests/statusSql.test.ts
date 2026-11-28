import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

const sql = (name: string) => readFileSync(new URL(`../sql/${name}`, import.meta.url), "utf8");

let db: PGlite;

// One database for the file (starting Postgres is the slow part), emptied between tests.
beforeAll(async () => {
  db = new PGlite();
  await db.exec("create role anon nologin; create role authenticated nologin;");
  await db.exec(sql("001_status_events.sql"));
}, 60_000);
beforeEach(async () => {
  await db.exec("delete from status_events");
});
afterAll(async () => {
  await db.close();
});

type Kind = "heartbeat" | "boot" | "shutdown";
/** Inserts events at "minutes ago" offsets, so the tests never depend on the wall clock. */
async function events(...rows: [minutesAgo: number, kind: Kind][]) {
  const values = rows.map(([m, k]) => `(now() - interval '${m} minutes', '${k}')`).join(",");
  await db.exec(`insert into status_events (at, kind) values ${values}`);
}
/** One heartbeat a minute from `from` to `to` minutes ago (inclusive). */
const beats = (from: number, to: number): [number, Kind][] =>
  Array.from({ length: from - to + 1 }, (_, i) => [from - i, "heartbeat"]);

const one = async <T>(query: string) => (await db.query<T>(query)).rows[0];
const all = async <T>(query: string) => (await db.query<T>(query)).rows;

describe("status_gaps", () => {
  it("finds nothing when heartbeats are regular", async () => {
    await events([180, "boot"], ...beats(179, 1));
    expect(await all("select * from status_gaps")).toEqual([]);
    expect((await one<{ state: string }>("select state from status_current")).state).toBe("operational");
  });

  it("reads an outage out of the gap, with no shutdown before it", async () => {
    await events([120, "boot"], ...beats(119, 60), [40, "boot"], ...beats(39, 1));
    const gaps = await all<{ label: string; duration_seconds: string; counts_as_downtime: boolean; ongoing: boolean }>(
      "select * from status_gaps",
    );
    expect(gaps).toHaveLength(1);
    expect(gaps[0]).toMatchObject({ label: "outage", counts_as_downtime: true, ongoing: false });
    expect(Number(gaps[0].duration_seconds)).toBe(20 * 60);
  });

  it("labels a clean shutdown then boot as a restart, even a short one", async () => {
    await events([60, "heartbeat"], [59.5, "shutdown"], [59, "boot"], ...beats(58, 1));
    const gaps = await all<{ label: string; counts_as_downtime: boolean }>("select * from status_gaps");
    expect(gaps).toEqual([expect.objectContaining({ label: "restart", counts_as_downtime: false })]);
  });

  it("labels a long clean shutdown as idle (free-plan sleep), not an outage", async () => {
    await events([300, "heartbeat"], [299, "shutdown"], [30, "boot"], ...beats(29, 1));
    const gaps = await all<{ label: string }>("select * from status_gaps");
    expect(gaps.map((g) => g.label)).toEqual(["idle"]);
  });

  it("ignores a gap under the threshold but counts one over it", async () => {
    await events([30, "heartbeat"], [28, "heartbeat"], [25, "heartbeat"], ...beats(24, 1));
    // 2 min is fine, 3 min is a miss.
    const gaps = await all<{ duration_seconds: string }>("select * from status_gaps");
    expect(gaps.map((g) => Number(g.duration_seconds))).toEqual([180]);
  });

  it("reports an outage that is still going on", async () => {
    await events([60, "boot"], ...beats(59, 10));
    const gaps = await all<{ label: string; ongoing: boolean; counts_as_downtime: boolean }>("select * from status_gaps");
    expect(gaps).toEqual([expect.objectContaining({ label: "outage", ongoing: true, counts_as_downtime: true })]);
    expect((await one<{ state: string }>("select state from status_current")).state).toBe("outage");
  });
});

describe("status_current", () => {
  it("is unknown with no data", async () => {
    expect((await one<{ state: string }>("select state from status_current")).state).toBe("unknown");
  });

  it("tells restarting from idle after a clean shutdown", async () => {
    await events([5, "heartbeat"], [2, "shutdown"]);
    expect((await one<{ state: string }>("select state from status_current")).state).toBe("restarting");
    await db.exec("delete from status_events");
    await events([60, "heartbeat"], [30, "shutdown"]);
    expect((await one<{ state: string }>("select state from status_current")).state).toBe("idle");
  });
});

describe("uptime", () => {
  it("is 100% with no outages", async () => {
    await events([180, "boot"], ...beats(179, 1));
    const u = await one<{ uptime_30d: string; uptime_90d: string }>("select * from status_uptime");
    expect(Number(u.uptime_30d)).toBe(100);
    expect(Number(u.uptime_90d)).toBe(100);
  });

  it("drops by the outage share of the observed time", async () => {
    // 120 minutes watched, 20 of them down.
    await events([120, "boot"], ...beats(119, 60), [40, "boot"], ...beats(39, 1));
    const u = await one<{ uptime_30d: string; uptime_90d: string }>("select * from status_uptime");
    expect(Number(u.uptime_90d)).toBeCloseTo(83.33, 1);
    expect(Number(u.uptime_30d)).toBeCloseTo(83.33, 1);
  });

  it("does not count restarts or idle time against uptime", async () => {
    await events([300, "heartbeat"], [299, "shutdown"], [60, "boot"], ...beats(59, 1));
    expect(Number((await one<{ uptime_90d: string }>("select uptime_90d from status_uptime")).uptime_90d)).toBe(100);
  });

  it("is null, not 100, when nothing has been recorded", async () => {
    const u = await one<{ uptime_30d: string | null; uptime_90d: string | null }>("select * from status_uptime");
    expect(u).toEqual({ uptime_30d: null, uptime_90d: null });
  });
});

describe("status_daily", () => {
  it("returns 90 days and shows no data before the first event", async () => {
    await events([180, "boot"], ...beats(179, 1));
    const days = await all<{ observed_seconds: string; uptime_pct: string | null }>("select * from status_daily");
    expect(days).toHaveLength(90);
    expect(Number(days[0].observed_seconds)).toBe(0);
    expect(days[0].uptime_pct).toBeNull();
  });

  it("splits an outage that crosses midnight between the two days", async () => {
    // yesterday 00:00 UTC is the anchor: down from 00:00-30min to 00:00+30min.
    const ys = "(date_trunc('day', now() at time zone 'utc') - interval '1 day') at time zone 'utc'";
    await db.exec(`
      insert into status_events (at, kind)
      select ${ys} - make_interval(mins => m), 'heartbeat' from generate_series(30, 60) m;
      insert into status_events (at, kind)
      select ${ys} + make_interval(mins => m), 'heartbeat' from generate_series(30, 60) m;
      insert into status_events (at, kind) values (${ys} + interval '61 minutes', 'shutdown');
    `);
    const rows = await all<{ days_ago: number; downtime_seconds: string; observed_seconds: string; uptime_pct: string }>(`
      select ((now() at time zone 'utc')::date - day)::int as days_ago, downtime_seconds, observed_seconds, uptime_pct
      from status_daily where day >= (now() at time zone 'utc')::date - 2 order by day`);
    const dayBefore = rows.find((r) => r.days_ago === 2)!;
    const yesterday = rows.find((r) => r.days_ago === 1)!;
    expect(Number(dayBefore.downtime_seconds)).toBe(1800);
    expect(Number(dayBefore.observed_seconds)).toBe(3600);
    expect(Number(dayBefore.uptime_pct)).toBe(50);
    expect(Number(yesterday.downtime_seconds)).toBe(1800);
    expect(Number(yesterday.uptime_pct)).toBeCloseTo(97.92, 2);
  });
});

describe("public exposure", () => {
  it("lets the public read the summary views but not the raw events", async () => {
    await events([10, "boot"], ...beats(9, 1));
    await db.exec("set role anon");
    for (const view of ["status_current", "status_daily", "status_uptime", "status_incidents"]) {
      await expect(db.query(`select * from ${view}`)).resolves.toBeDefined();
    }
    await expect(db.query("select * from status_events")).rejects.toThrow(/permission denied/i);
    await expect(db.query("select * from status_gaps")).rejects.toThrow(/permission denied/i);
    await db.exec("reset role");
  });

  it("exposes no columns beyond timestamps, a label and counts", async () => {
    const cols = await all<{ table_name: string; column_name: string }>(`
      select table_name, column_name from information_schema.columns
      where table_name in ('status_current','status_daily','status_uptime','status_incidents')`);
    expect(cols.map((c) => `${c.table_name}.${c.column_name}`).sort()).toEqual(
      [
        "status_current.state", "status_current.last_event_at",
        "status_daily.day", "status_daily.observed_seconds", "status_daily.downtime_seconds",
        "status_daily.outages", "status_daily.other_incidents", "status_daily.uptime_pct",
        "status_uptime.uptime_30d", "status_uptime.uptime_90d",
        "status_incidents.started_at", "status_incidents.ended_at", "status_incidents.label",
        "status_incidents.ongoing", "status_incidents.duration_seconds",
      ].sort(),
    );
  });
});

describe("admins table", () => {
  it("is keyed to auth users and removed with them", async () => {
    await db.exec("create schema auth; create table auth.users (id uuid primary key, email text);");
    await db.exec(sql("002_admins.sql"));
    const id = "11111111-1111-4111-8111-111111111111";
    await db.exec(`insert into auth.users values ('${id}', 'me@example.com'); insert into public.admins (user_id) values ('${id}');`);
    expect(await all("select * from public.admins")).toHaveLength(1);
    await db.exec(`delete from auth.users where id = '${id}'`);
    expect(await all("select * from public.admins")).toHaveLength(0);
  });
});
