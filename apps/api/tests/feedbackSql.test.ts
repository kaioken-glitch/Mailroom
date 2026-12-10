import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

it("010 creates the feedback table, can be re-run, and enforces its rules", async () => {
  const db = new PGlite();
  await db.exec(`create schema auth; create table auth.users (id uuid primary key default gen_random_uuid());
    insert into auth.users default values;`);
  const sql = readFileSync("sql/010_feedback.sql", "utf8");
  await db.exec(sql);
  await db.exec(sql);
  const uid = ((await db.query(`select id from auth.users`)).rows[0] as { id: string }).id;

  const ins = (kind: string, key: string) =>
    db.query(`insert into public.feedback (user_id, kind, message, idempotency_key) values ($1, $2, 'it broke', $3) returning email_status, github_status`, [uid, kind, key]);

  const ok = (await ins("bug", "k1")).rows[0] as { email_status: string; github_status: string };
  expect(ok).toEqual({ email_status: "pending", github_status: "pending" });

  await expect(ins("bug", "k1")).rejects.toThrow(); // same key twice
  await expect(ins("rant", "k2")).rejects.toThrow(); // unknown kind
  await expect(db.query(`update public.feedback set github_status = 'maybe'`)).rejects.toThrow();

  const rls = await db.query(`select relrowsecurity from pg_class where relname = 'feedback'`);
  expect((rls.rows[0] as { relrowsecurity: boolean }).relrowsecurity).toBe(true);
});
