import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

it("007 trusted_senders migration runs twice, keeps one row per user and address, stores lower-case only", async () => {
  const db = new PGlite();
  await db.exec(`create schema auth; create table auth.users (id uuid primary key default gen_random_uuid());
    insert into auth.users default values;`);
  const sql = readFileSync("sql/007_trusted_senders.sql", "utf8");
  await db.exec(sql);
  await db.exec(sql);
  const uid = ((await db.query(`select id from auth.users`)).rows[0] as { id: string }).id;
  await db.query(`insert into public.trusted_senders (user_id, email) values ($1, 'a@x.com')`, [uid]);
  await expect(db.query(`insert into public.trusted_senders (user_id, email) values ($1, 'a@x.com')`, [uid])).rejects.toThrow();
  await expect(db.query(`insert into public.trusted_senders (user_id, email) values ($1, 'A@X.com')`, [uid])).rejects.toThrow();
});
