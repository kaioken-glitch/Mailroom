import request from "supertest";
import { describe, expect, it } from "vitest";
import express from "express";
import { createApp } from "../src/app";
import { createStatusRouter } from "../src/routes/status";

describe("health", () => {
  it("GET /health returns ok", async () => {
    const res = await request(createApp()).get("/health");
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ ok: true });
  });

  it("returns 404 json for unknown routes", async () => {
    const res = await request(createApp()).get("/nope");
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: "Not found" });
  });
});

describe("status page", () => {
  it("GET / serves the HTML status page", async () => {
    const res = await request(createApp()).get("/");
    expect(res.status).toBe(200);
    expect(res.type).toBe("text/html");
    expect(res.text).toContain("All systems operational");
  });
});

describe("status page in production", () => {
  const prod = () => express().use("/", createStatusRouter(true));

  it("is a tiny page that links to the public status page", async () => {
    const res = await request(prod()).get("/");
    expect(res.status).toBe(200);
    expect(res.text).toContain("API is up");
    expect(res.text).toContain("/status");
  });

  it("no longer carries the live terminal or server details", async () => {
    const res = await request(prod()).get("/");
    expect(res.text).not.toContain("traffic.log");
    expect(res.text).not.toContain("Running for");
  });
});
