import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import type { Authenticator } from "../src/middleware/auth";
import type { CompanySummary, MessageView, ThreadReadStore, ThreadSummary } from "../src/modules/threads/types";
import { createCompaniesRouter } from "../src/routes/companies";
import { createThreadsRouter } from "../src/routes/threads";

interface Body {
  threads: ThreadSummary[];
  nextBefore: string | null;
  thread: ThreadSummary;
  messages: MessageView[];
  support: { open: number };
  promo: number;
  companies: CompanySummary[];
}
const json = (r: { body: unknown }) => r.body as Body;

const T1 = "11111111-1111-4111-8111-111111111111";
const T2 = "22222222-2222-4222-8222-222222222222";
const T3 = "33333333-3333-4333-8333-333333333333";

const authenticate: Authenticator = (token) =>
  Promise.resolve(token === "tok-a" ? { id: "a" } : token === "tok-b" ? { id: "b" } : null);
const A = { Authorization: "Bearer tok-a" };
const B = { Authorization: "Bearer tok-b" };

const thread = (id: string, over: Partial<ThreadSummary> = {}): ThreadSummary => ({
  id,
  subject: "Refund #4821",
  category: "support",
  status: "open",
  awaiting: "you",
  senderName: "Jumia Care",
  senderEmail: "support@jumia.co.ke",
  senderDomain: "jumia.co.ke",
  companyId: "c1",
  lastMessageAt: "2026-11-30T10:00:00.000Z",
  preview: "Please confirm your M-Pesa number.",
  unreadCount: 1,
  ...over,
});

function fakeStore() {
  const owned: Record<string, ThreadSummary[]> = {
    a: [
      thread(T1),
      thread(T2, { category: "promo", status: "update", awaiting: null, lastMessageAt: "2026-11-29T10:00:00.000Z", subject: "Deals" }),
    ],
    b: [thread(T3, { subject: "B's private thread" })],
  };
  const msgs: Record<string, MessageView[]> = {
    [T1]: [
      { id: "m1", direction: "inbound", category: "support", fromEmail: "support@jumia.co.ke", fromName: null, subject: "Refund", bodyText: "Hi", attachments: [], read: false, createdAt: "2026-11-30T10:00:00.000Z" },
    ],
  };
  const readCalls: string[] = [];
  const store: ThreadReadStore = {
    listThreads: (u, f) =>
      Promise.resolve(
        (owned[u] ?? [])
          .filter((t) => (!f.category || t.category === f.category) && (!f.status || t.status === f.status) && (!f.before || t.lastMessageAt < f.before))
          .sort((x, y) => y.lastMessageAt.localeCompare(x.lastMessageAt))
          .slice(0, f.limit),
      ),
    getThread: (u, id) => Promise.resolve((owned[u] ?? []).find((t) => t.id === id) ?? null),
    listMessages: (u, id) => Promise.resolve((owned[u] ?? []).some((t) => t.id === id) ? (msgs[id] ?? []) : []),
    markRead: (u, id) => {
      readCalls.push(`${u}:${id}`);
      return Promise.resolve();
    },
    setStatus: (u, id, status) => {
      const t = (owned[u] ?? []).find((x) => x.id === id && x.category === "support");
      if (!t) return Promise.resolve(null);
      t.status = status;
      return Promise.resolve(t);
    },
    trustSender: (u, id) => {
      const t = (owned[u] ?? []).find((x) => x.id === id);
      if (!t) return Promise.resolve(null);
      t.senderVerified = true;
      return Promise.resolve(t);
    },
    deleteThread: (u, id) => {
      const list = owned[u] ?? [];
      const at = list.findIndex((t) => t.id === id);
      if (at === -1) return Promise.resolve(false);
      list.splice(at, 1);
      return Promise.resolve(true);
    },
    counts: (u) =>
      Promise.resolve({
        support: { open: (owned[u] ?? []).filter((t) => t.category === "support").length, awaitingYou: 1 },
        update: 0,
        promo: 1,
        security: 0,
        unreadMessages: 1,
      }),
    companySummaries: () =>
      Promise.resolve<CompanySummary[]>([
        { id: null, name: "acme.com", domain: "acme.com", threadCount: 1, openCount: 0, lastMessageAt: "2026-11-01T00:00:00.000Z" },
        { id: "c1", name: "Jumia", domain: "jumia.co.ke", threadCount: 2, openCount: 1, lastMessageAt: "2026-11-30T10:00:00.000Z" },
      ]),
  };
  const app = createApp({
    threadsRouter: createThreadsRouter({ store, authenticate }),
    companiesRouter: createCompaniesRouter({ store, authenticate }),
  });
  return { app, readCalls };
}

describe("GET /api/threads", () => {
  it("requires sign-in", async () => {
    const { app } = fakeStore();
    expect((await request(app).get("/api/threads")).status).toBe(401);
    expect((await request(app).get("/api/threads").set("Authorization", "Bearer nope")).status).toBe(401);
  });

  it("lists only the signed-in user's threads, newest first", async () => {
    const { app } = fakeStore();
    const a = await request(app).get("/api/threads").set(A);
    expect(json(a).threads.map((t: ThreadSummary) => t.id)).toEqual([T1, T2]);
    const b = await request(app).get("/api/threads").set(B);
    expect(json(b).threads.map((t: ThreadSummary) => t.id)).toEqual([T3]);
  });

  it("filters by category and status, and rejects bad filters", async () => {
    const { app } = fakeStore();
    const r = await request(app).get("/api/threads?category=promo").set(A);
    expect(json(r).threads.map((t: ThreadSummary) => t.id)).toEqual([T2]);
    expect((await request(app).get("/api/threads?category=spam").set(A)).status).toBe(400);
    expect((await request(app).get("/api/threads?limit=500").set(A)).status).toBe(400);
  });

  it("pages with nextBefore", async () => {
    const { app } = fakeStore();
    const first = await request(app).get("/api/threads?limit=1").set(A);
    expect(json(first).nextBefore).toBe("2026-11-30T10:00:00.000Z");
    const second = await request(app).get(`/api/threads?limit=1&before=${encodeURIComponent(json(first).nextBefore ?? "")}`).set(A);
    expect(json(second).threads.map((t: ThreadSummary) => t.id)).toEqual([T2]);
    const all = await request(app).get("/api/threads?limit=10").set(A);
    expect(json(all).nextBefore).toBeNull();
  });
});

describe("GET /api/threads/:id", () => {
  it("returns the thread with its messages", async () => {
    const { app } = fakeStore();
    const r = await request(app).get(`/api/threads/${T1}`).set(A);
    expect(r.status).toBe(200);
    expect(json(r).thread.id).toBe(T1);
    expect(json(r).messages).toHaveLength(1);
  });

  it("404s for another user's thread and for a malformed id, without leaking either", async () => {
    const { app } = fakeStore();
    expect((await request(app).get(`/api/threads/${T3}`).set(A)).status).toBe(404);
    expect((await request(app).get("/api/threads/not-a-uuid").set(A)).status).toBe(404);
  });

  it("does not treat 'counts' as an id", async () => {
    const { app } = fakeStore();
    const r = await request(app).get("/api/threads/counts").set(A);
    expect(json(r).support.open).toBe(1);
    expect(json(r).promo).toBe(1);
  });
});

describe("POST /api/threads/:id/read and PATCH /api/threads/:id", () => {
  it("marks read only for threads the user owns", async () => {
    const { app, readCalls } = fakeStore();
    expect((await request(app).post(`/api/threads/${T1}/read`).set(A)).status).toBe(204);
    expect((await request(app).post(`/api/threads/${T3}/read`).set(A)).status).toBe(404);
    expect(readCalls).toEqual([`a:${T1}`]);
  });

  it("resolves and reopens a support thread", async () => {
    const { app } = fakeStore();
    const r = await request(app).patch(`/api/threads/${T1}`).set(A).send({ status: "resolved" });
    expect(r.status).toBe(200);
    expect(json(r).thread.status).toBe("resolved");
    const reopened = await request(app).patch(`/api/threads/${T1}`).set(A).send({ status: "open" });
    expect(json(reopened).thread.status).toBe("open");
  });

  it("refuses non-support threads, other users' threads and bad bodies", async () => {
    const { app } = fakeStore();
    expect((await request(app).patch(`/api/threads/${T2}`).set(A).send({ status: "resolved" })).status).toBe(404);
    expect((await request(app).patch(`/api/threads/${T3}`).set(A).send({ status: "resolved" })).status).toBe(404);
    expect((await request(app).patch(`/api/threads/${T1}`).set(A).send({ status: "update" })).status).toBe(400);
  });
});

describe("POST /api/threads/:id/trust", () => {
  it("marks the sender safe for the owner and refuses everyone else", async () => {
    const { app } = fakeStore();
    const ok = await request(app).post(`/api/threads/${T1}/trust`).set(A);
    expect(ok.status).toBe(200);
    expect(json(ok).thread.senderVerified).toBe(true);
    expect((await request(app).post(`/api/threads/${T3}/trust`).set(A)).status).toBe(404);
    expect((await request(app).post(`/api/threads/not-an-id/trust`).set(A)).status).toBe(404);
    expect((await request(app).post(`/api/threads/${T1}/trust`)).status).toBe(401);
  });
});

describe("DELETE /api/threads/:id", () => {
  it("deletes the owner's thread, whatever its category", async () => {
    const { app } = fakeStore();
    const del = await request(app).delete(`/api/threads/${T2}`).set(A);
    expect(del.status).toBe(204);
    expect(del.text).toBe("");
    expect((await request(app).get(`/api/threads/${T2}`).set(A)).status).toBe(404);
    expect(json(await request(app).get("/api/threads").set(A)).threads.map((t) => t.id)).toEqual([T1]);
  });

  it("refuses other users' threads without touching them, malformed ids and anonymous calls", async () => {
    const { app } = fakeStore();
    expect((await request(app).delete(`/api/threads/${T3}`).set(A)).status).toBe(404);
    expect((await request(app).delete(`/api/threads/not-an-id`).set(A)).status).toBe(404);
    expect((await request(app).delete(`/api/threads/${T1}`)).status).toBe(401);
    expect((await request(app).get(`/api/threads/${T3}`).set(B)).status).toBe(200);
  });

  it("404s when the thread is already gone", async () => {
    const { app } = fakeStore();
    expect((await request(app).delete(`/api/threads/${T1}`).set(A)).status).toBe(204);
    expect((await request(app).delete(`/api/threads/${T1}`).set(A)).status).toBe(404);
  });
});

describe("GET /api/companies", () => {
  it("requires sign-in and returns companies newest activity first", async () => {
    const { app } = fakeStore();
    expect((await request(app).get("/api/companies")).status).toBe(401);
    const r = await request(app).get("/api/companies").set(A);
    expect(json(r).companies.map((c: CompanySummary) => c.domain)).toEqual(["jumia.co.ke", "acme.com"]);
  });
});
