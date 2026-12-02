import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
it("005 security migration runs, is re-runnable, blocks reserved names, keeps old rows", async () => {
  const db = new PGlite();
  await db.exec(`create table public.profiles (id uuid primary key default gen_random_uuid(), username text);
    create table public.threads (id uuid primary key default gen_random_uuid());
    create table public.messages (id uuid primary key default gen_random_uuid());
    insert into public.profiles(username) values ('admin'),('alex');`);
  const sql = readFileSync("sql/005_security_hardening.sql", "utf8");
  await db.exec(sql); await db.exec(sql);
  await expect(db.exec(`insert into public.profiles(username) values ('postmaster')`)).rejects.toThrow();
  await expect(db.exec(`insert into public.profiles(username) values ('Support')`)).rejects.toThrow();
  await db.exec(`insert into public.profiles(username) values ('jane.doe')`);
  const r = await db.query(`select count(*)::int as n from public.profiles`);
  expect((r.rows[0] as {n:number}).n).toBe(3);
  const c = await db.query(`select column_name from information_schema.columns where table_name='threads' and column_name='sender_verified'`);
  expect(c.rows.length).toBe(1);
});
