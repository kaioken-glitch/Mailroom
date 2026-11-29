import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { clearTraffic, recentTraffic } from "../src/lib/requestFeed";
import { requireAuth } from "../src/middleware/auth";
import { requireAdmin } from "../src/middleware/requireAdmin";
import type { AdminStore } from "../src/modules/admin/adminStore";
import type { FeedEntry } from "../src/lib/requestFeed";
import type { DowntimeReport, StatusReader } from "../src/modules/status/statusReader";
import { createAdminRouter } from "../src/routes/admin";

const authenticate = (t: string) =>
  Promise.resolve(t === "admin" ? { id: "u-admin", email: "me@example.com" } : t === "user" ? { id: "u-user" } : null);
const store: AdminStore = { isAdmin: (id) => Promise.resolve(id === "u-admin") };

const entry: FeedEntry = { at: 1, method: "GET", path: "/api/threads/████", status: 200, ms: 12, who: "ab12", tag: "ok" };
const report: DowntimeReport = {
  state: "operational",
  lastEventAt: "2026-11-28T10:00:00Z",
  gaps: [
    { startedAt: "2026-11-26T14:02:00Z", endedAt: "2026-11-26T14:09:00Z", label: "outage", ongoing: false, countsAsDowntime: true, durationSeconds: 420 },
  ],
};
const reader: StatusReader = { downtime: () => Promise.resolve(report) };

function build(admins: AdminStore = store, status: StatusReader | null = reader) {
  const router = createAdminRouter({ authenticate, store: admins, status: status ?? undefined, traffic: () => [entry] });
  // A stand-in for the real admin routes that arrive in later steps.
  router.get("/secret", (_req, res) => {
    res.json({ secret: true });
  });
  return createApp({ adminRouter: router });
}
const get = (app: ReturnType<typeof build>, path: string, token?: string) => {
  const r = request(app).get(path);
  return token ? r.set("Authorization", `Bearer ${token}`) : r;
};

describe("GET /api/admin/me", () => {
  it("needs a session", async () => {
    const app = build();
    expect((await get(app, "/api/admin/me")).status).toBe(401);
    expect((await get(app, "/api/admin/me", "bogus")).status).toBe(401);
  });

  it("tells an admin they are one", async () => {
    const res = await get(build(), "/api/admin/me", "admin");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ isAdmin: true, email: "me@example.com" });
  });

  it("tells a normal user they are not, without an error", async () => {
    const res = await get(build(), "/api/admin/me", "user");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ isAdmin: false, email: null });
  });
});

describe("admin only routes", () => {
  it("refuse anonymous callers with 401", async () => {
    expect((await get(build(), "/api/admin/secret")).status).toBe(401);
  });

  it("refuse signed-in non-admins with 403", async () => {
    const res = await get(build(), "/api/admin/secret", "user");
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ error: "Admin access required" });
  });

  it("let admins through", async () => {
    const res = await get(build(), "/api/admin/secret", "admin");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ secret: true });
  });

  it("fail closed when the admins lookup errors", async () => {
    const broken: AdminStore = { isAdmin: () => Promise.reject(new Error("db down")) };
    const res = await get(build(broken), "/api/admin/secret", "admin");
    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: "Something went wrong" });
  });
});

describe("GET /api/admin/traffic", () => {
  it("is closed to anonymous and non-admin callers", async () => {
    expect((await get(build(), "/api/admin/traffic")).status).toBe(401);
    expect((await get(build(), "/api/admin/traffic", "user")).status).toBe(403);
  });

  it("gives an admin the redacted live feed, never cached", async () => {
    const res = await get(build(), "/api/admin/traffic", "admin");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ entries: [entry] });
    expect(res.header["cache-control"]).toBe("no-store");
  });
});

describe("GET /api/admin/downtime", () => {
  it("is closed to non-admins", async () => {
    expect((await get(build(), "/api/admin/downtime", "user")).status).toBe(403);
  });

  it("gives an admin the downtime detail", async () => {
    const res = await get(build(), "/api/admin/downtime", "admin");
    expect(res.status).toBe(200);
    expect(res.body).toEqual(report);
  });

  it("answers 503 when status data is not configured", async () => {
    const res = await get(build(store, null), "/api/admin/downtime", "admin");
    expect(res.status).toBe(503);
  });
});

describe("admin traffic in the live feed", () => {
  beforeEach(() => clearTraffic());

  it("leaves out the admin page's own successful polling", async () => {
    const app = build();
    await get(app, "/api/admin/me", "admin");
    await get(app, "/api/admin/traffic", "admin");
    expect(recentTraffic(10)).toEqual([]);
  });

  it("still shows someone knocking on the admin door", async () => {
    const app = build();
    await get(app, "/api/admin/traffic", "user");
    await get(app, "/api/admin/me");
    expect(recentTraffic(10)).toMatchObject([
      { path: "/api/admin/traffic", status: 403, tag: "denied" },
      { path: "/api/admin/me", status: 401, tag: "denied" },
    ]);
  });
});

describe("requireAdmin on its own", () => {
  it("blocks when mounted after requireAuth", async () => {
    const app = express();
    app.get("/x", requireAuth(authenticate), requireAdmin(store), (_req, res) => {
      res.json({ ok: true });
    });
    expect((await request(app).get("/x").set("Authorization", "Bearer user")).status).toBe(403);
    expect((await request(app).get("/x").set("Authorization", "Bearer admin")).status).toBe(200);
  });
});

describe("admin route when not configured", () => {
  it("answers 503 instead of crashing", async () => {
    const res = await request(createApp()).get("/api/admin/me");
    expect(res.status).toBe(503);
  });
});
