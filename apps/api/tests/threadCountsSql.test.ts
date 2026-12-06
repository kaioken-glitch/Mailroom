import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

it("008 thread_counts() returns every badge number for one user only, and can be re-run", async () => {
  const db = new PGlite();
  await db.exec(`
    create table public.threads (id uuid primary key default gen_random_uuid(), user_id uuid not null, category text, status text, awaiting text);
    create table public.messages (id uuid primary key default gen_random_uuid(), user_id uuid not null, direction text, read_at timestamptz);
    insert into public.threads (user_id, category, status, awaiting) values
      ('00000000-0000-0000-0000-000000000001','support','open','you'),
      ('00000000-0000-0000-0000-000000000001','support','open','company'),
      ('00000000-0000-0000-0000-000000000001','support','resolved',null),
      ('00000000-0000-0000-0000-000000000001','update','update',null),
      ('00000000-0000-0000-0000-000000000001','promo','update',null),
      ('00000000-0000-0000-0000-000000000001','security','update',null),
      ('00000000-0000-0000-0000-000000000002','support','open','you');
    insert into public.messages (user_id, direction, read_at) values
      ('00000000-0000-0000-0000-000000000001','inbound',null),
      ('00000000-0000-0000-0000-000000000001','inbound',now()),
      ('00000000-0000-0000-0000-000000000001','outbound',null),
      ('00000000-0000-0000-0000-000000000002','inbound',null);`);
  const sql = readFileSync("sql/008_thread_counts.sql", "utf8");
  await db.exec(sql);
  await db.exec(sql);
  const r = await db.query(`select public.thread_counts('00000000-0000-0000-0000-000000000001') as c`);
  expect((r.rows[0] as { c: unknown }).c).toEqual({ open: 2, awaitingYou: 1, update: 1, promo: 1, security: 1, unread: 1 });
  const none = await db.query(`select public.thread_counts('00000000-0000-0000-0000-000000000009') as c`);
  expect((none.rows[0] as { c: unknown }).c).toEqual({ open: 0, awaitingYou: 0, update: 0, promo: 0, security: 0, unread: 0 });
});
