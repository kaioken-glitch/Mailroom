import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app";
import { AmbiguousError } from "../src/modules/outbound/debouncer";
import { createReplyQueue } from "../src/modules/outbound/replyQueue";
import type { Debouncer } from "../src/modules/outbound/debouncer";
import type {
  Mailer,
  OutboundEmail,
  OutboundRow,
  ReplyContext,
  ReplyJob,
  ReplyStore,
  SentMessageInput,
} from "../src/modules/outbound/types";
import { createReplyRouter } from "../src/routes/emails.reply";

const T1 = "11111111-1111-4111-8111-111111111111";
const KEY = "key-00000001";

function fakeStore(username: string | null) {
  const rows = new Map<string, OutboundRow>();
  const recorded: SentMessageInput[] = [];
  const ctx: ReplyContext = {
    threadId: T1,
    subject: "Refund #4821",
    senderEmail: "support@jumia.co.ke",
    replyToken: "abc123def456",
    username,
    lastMessageId: "m3@jumia.co.ke",
    lastReferences: "<m1@jumia.co.ke> <m2@jumia.co.ke>",
  };
  const byId = (id: string) => [...rows.values()].find((r) => r.id === id);

  const store: ReplyStore = {
    getReplyContext: (userId, threadId) => Promise.resolve(userId === "u1" && threadId === T1 ? ctx : null),
    createOutbound: ({ userId, threadId, idempotencyKey, bodyHash }) => {
      const k = `${userId}:${idempotencyKey}`;
      const found = rows.get(k);
      if (found) return Promise.resolve({ row: found, created: false });
      const row: OutboundRow = { id: `r${rows.size + 1}`, threadId, status: "pending", bodyHash };
      rows.set(k, row);
      return Promise.resolve({ row, created: true });
    },
    findOutbound: (userId, key) => Promise.resolve(rows.get(`${userId}:${key}`) ?? null),
    getOutboundStatus: (id) => Promise.resolve(byId(id)?.status ?? null),
    markOutbound: (id, patch) => {
      const row = byId(id);
      if (row) row.status = patch.status;
      return Promise.resolve();
    },
    recordSentMessage: (m) => {
      recorded.push(m);
      return Promise.resolve();
    },
    countOutboundSince: () => Promise.resolve(0),
  };
  return { store, rows, recorded };
}

let current: { queue: Debouncer<ReplyJob> } | undefined;

function build(opts: { username?: string | null; send?: (e: OutboundEmail) => Promise<{ providerMessageId: string }> } = {}) {
  const sent: OutboundEmail[] = [];
  const mailer: Mailer = {
    send: (e) => {
      sent.push(e);
      return opts.send ? opts.send(e) : Promise.resolve({ providerMessageId: "pm-1" });
    },
  };
  const { store, rows, recorded } = fakeStore(opts.username === undefined ? "alex94" : opts.username);
  const queue = createReplyQueue({ store, mailer });
  current = { queue };
  const router = createReplyRouter({
    authenticate: (t) => Promise.resolve(t === "good" ? { id: "u1" } : null),
    store,
    queue,
    domain: "in.test",
    minWindowMs: 10,
  });
  const app = createApp({ replyRouter: router });
  return { app, sent, rows, recorded, queue };
}

const post = (app: ReturnType<typeof createApp>, body: object, token = "good") =>
  request(app).post("/api/emails/reply").set("Authorization", `Bearer ${token}`).send(body);

const good = { threadId: T1, body: "Any update on this?", undoSeconds: 0, idempotencyKey: KEY };
const firstStatus = (rows: Map<string, OutboundRow>) => [...rows.values()][0]?.status;

afterEach(() => {
  current?.queue.shutdown();
  current = undefined;
});

describe("POST /api/emails/reply", () => {
  it("rejects requests without a session", async () => {
    const { app } = build();
    const res = await request(app).post("/api/emails/reply").send(good);
    expect(res.status).toBe(401);
    expect((await post(app, good, "bad")).status).toBe(401);
  });

  it("validates the body", async () => {
    const { app } = build();
    const res = await post(app, { ...good, body: "   " });
    expect(res.status).toBe(400);
    expect((await post(app, { ...good, threadId: "nope" })).status).toBe(400);
  });

  it("returns 404 for a thread the user does not own", async () => {
    const { app } = build();
    const res = await post(app, { ...good, threadId: "22222222-2222-4222-8222-222222222222" });
    expect(res.status).toBe(404);
  });

  it("asks the user to set up their address first", async () => {
    const { app } = build({ username: null });
    expect((await post(app, good)).status).toBe(409);
  });

  it("sends a threaded email and records it", async () => {
    const { app, sent, rows, recorded } = build();
    const res = await post(app, good);
    expect(res.status).toBe(202);
    expect(res.body).toMatchObject({ status: "owner" });

    await vi.waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({
      from: "alex94@in.test",
      to: "support@jumia.co.ke",
      subject: "Re: Refund #4821",
      replyTo: "alex94+abc123def456@in.test",
      inReplyTo: "<m3@jumia.co.ke>",
      references: "<m1@jumia.co.ke> <m2@jumia.co.ke> <m3@jumia.co.ke>",
    });
    await vi.waitFor(() => expect(firstStatus(rows)).toBe("sent"));
    expect(recorded).toHaveLength(1);
  });

  it("does not send twice for the same idempotency key", async () => {
    const { app, sent, rows } = build();
    await post(app, good);
    await vi.waitFor(() => expect(firstStatus(rows)).toBe("sent"));

    const again = await post(app, good);
    expect(again.status).toBe(200);
    expect(again.body).toMatchObject({ status: "sent", duplicate: true });
    expect(sent).toHaveLength(1);
  });

  it("rejects an idempotency key reused with different content", async () => {
    const { app } = build();
    await post(app, { ...good, undoSeconds: 30 });
    const res = await post(app, { ...good, undoSeconds: 30, body: "Something else" });
    expect(res.status).toBe(409);
  });

  it("absorbs a double click and sends once, marking the extra as duplicate", async () => {
    const { app, sent, rows, queue } = build();
    const first = await post(app, { ...good, undoSeconds: 30 });
    const second = await post(app, { ...good, undoSeconds: 30, idempotencyKey: "key-00000002" });
    expect((first.body as { status: string }).status).toBe("owner");
    expect((second.body as { status: string }).status).toBe("absorbed");

    await queue.drain();

    expect(sent).toHaveLength(1);
    await vi.waitFor(() => expect([...rows.values()].map((r) => r.status).sort()).toEqual(["duplicate", "sent"]));
  });

  it("undo cancels a reply that is still inside its window", async () => {
    const { app, sent, rows } = build();
    await post(app, { ...good, undoSeconds: 30 });

    const undo = await request(app)
      .post("/api/emails/reply/undo")
      .set("Authorization", "Bearer good")
      .send({ idempotencyKey: KEY });

    expect(undo.status).toBe(200);
    await vi.waitFor(() => expect(firstStatus(rows)).toBe("cancelled"));
    expect(sent).toHaveLength(0);
  });

  it("undo is too late once the reply was sent", async () => {
    const { app, rows } = build();
    await post(app, good);
    await vi.waitFor(() => expect(firstStatus(rows)).toBe("sent"));

    const undo = await request(app)
      .post("/api/emails/reply/undo")
      .set("Authorization", "Bearer good")
      .send({ idempotencyKey: KEY });
    expect(undo.status).toBe(409);
  });

  it("marks a rejected send as failed", async () => {
    const { app, rows } = build({ send: () => Promise.reject(new Error("recipient rejected")) });
    await post(app, good);
    await vi.waitFor(() => expect(firstStatus(rows)).toBe("failed"));
  });

  it("marks an ambiguous send as unknown and does not retry it", async () => {
    const { app, sent, rows } = build({ send: () => Promise.reject(new AmbiguousError("timeout")) });
    await post(app, { ...good, undoSeconds: 30 });
    await post(app, { ...good, undoSeconds: 30, idempotencyKey: "key-00000002" });
    await current?.queue.drain();

    await vi.waitFor(() => expect(firstStatus(rows)).toBe("unknown"));
    expect(sent).toHaveLength(1);
  });
});

describe("reply route when not configured", () => {
  it("answers 503 instead of crashing", async () => {
    const res = await request(createApp()).post("/api/emails/reply").send({});
    expect(res.status).toBe(503);
  });
});