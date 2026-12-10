import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

it("009 adds reply routing columns and send kinds, can be re-run, and rejects unknown kinds", async () => {
  const db = new PGlite();
  await db.exec(`create schema auth; create table auth.users (id uuid primary key default gen_random_uuid());
    insert into auth.users default values;`);
  // Just the parts of 004 that 009 builds on (004 itself needs the pgcrypto extension, which PGlite lacks).
  await db.exec(`
    create table public.threads (
      id uuid primary key default gen_random_uuid(),
      user_id uuid not null references auth.users (id) on delete cascade,
      sender_email text not null
    );
    create table public.messages (
      id uuid primary key default gen_random_uuid(),
      thread_id uuid not null references public.threads (id) on delete cascade,
      user_id uuid not null references auth.users (id) on delete cascade,
      direction text not null
    );
    create table public.outbound_requests (
      id uuid primary key default gen_random_uuid(),
      user_id uuid not null references auth.users (id) on delete cascade,
      thread_id uuid not null references public.threads (id) on delete cascade,
      idempotency_key text not null,
      body_hash text not null,
      created_at timestamptz not null default now(),
      unique (user_id, idempotency_key)
    );
  `);
  const sql = readFileSync("sql/009_reply_routing.sql", "utf8");
  await db.exec(sql);
  await db.exec(sql);

  const uid = ((await db.query(`select id from auth.users`)).rows[0] as { id: string }).id;
  const t = await db.query(
    `insert into public.threads (user_id, sender_email, reply_address) values ($1, 'noreply@x.com', 'care@y.com') returning id, reply_address`,
    [uid],
  );
  const thread = t.rows[0] as { id: string; reply_address: string };
  expect(thread.reply_address).toBe("care@y.com");

  const old = await db.query(`insert into public.threads (user_id, sender_email) values ($1, 'a@x.com') returning reply_address`, [uid]);
  expect((old.rows[0] as { reply_address: string | null }).reply_address).toBeNull();

  await db.query(`insert into public.messages (thread_id, user_id, direction, reply_to) values ($1, $2, 'inbound', 'care@y.com')`, [thread.id, uid]);

  const o = await db.query(
    `insert into public.outbound_requests (user_id, thread_id, idempotency_key, body_hash) values ($1, $2, 'k1', 'h') returning kind`,
    [uid, thread.id],
  );
  expect((o.rows[0] as { kind: string }).kind).toBe("reply");
  await db.query(
    `insert into public.outbound_requests (user_id, thread_id, idempotency_key, body_hash, kind) values ($1, $2, 'k2', 'h', 'compose')`,
    [uid, thread.id],
  );
  await expect(
    db.query(`insert into public.outbound_requests (user_id, thread_id, idempotency_key, body_hash, kind) values ($1, $2, 'k3', 'h', 'bulk')`, [uid, thread.id]),
  ).rejects.toThrow();
});
