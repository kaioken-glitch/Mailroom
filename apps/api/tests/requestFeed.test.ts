import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { clearTraffic, recentTraffic, redactPath } from "../src/lib/requestFeed";

describe("redactPath", () => {
  it("masks ids and the query string", () => {
    expect(redactPath("/api/threads/3f2a9c1e-7b4d-4e8a-9c3f-1a2b3c4d5e6f/messages?token=secret")).toBe(
      "/api/threads/████/messages?████",
    );
    expect(redactPath("/api/companies/42")).toBe("/api/companies/████");
  });

  it("strips unprintable characters and shortens long paths", () => {
    expect(redactPath("/caf\u00e9\u0000")).toBe("/caf??");
    expect(redactPath(`/${"a".repeat(10)}/${"b".repeat(80)}`).length).toBeLessThanOrEqual(60);
  });
});

describe("request feed", () => {
  beforeEach(() => clearTraffic());

  it("flags scanner probes", async () => {
    await request(createApp()).get("/.env");
    expect(recentTraffic(5)).toMatchObject([{ method: "GET", path: "/.env", status: 404, tag: "probe" }]);
  });

  it("treats ordinary unknown routes as misses", async () => {
    await request(createApp()).get("/nope");
    expect(recentTraffic(5)).toMatchObject([{ path: "/nope", status: 404, tag: "miss" }]);
  });

  it("leaves out the status page and the health check", async () => {
    const app = createApp();
    await request(app).get("/");
    await request(app).get("/health");
    expect(recentTraffic(5)).toEqual([]);
  });

  it("never keeps the caller's address", async () => {
    await request(createApp()).get("/nope");
    const [entry] = recentTraffic(1);
    expect(JSON.stringify(entry)).not.toMatch(/127\.0\.0\.1|::1/);
    expect(entry?.who).toMatch(/^[0-9a-f]{4}$/);
  });

  it("shows recent traffic on the status page", async () => {
    const app = createApp();
    await request(app).get("/.env");
    const res = await request(app).get("/");
    expect(res.text).toContain("/.env");
    expect(res.text).toContain("probe");
  });
});