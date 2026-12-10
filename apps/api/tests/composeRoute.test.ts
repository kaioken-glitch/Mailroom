import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app";
import type { Debouncer } from "../src/modules/outbound/debouncer";
import { createReplyQueue } from "../src/modules/outbound/replyQueue";
import type { Mailer, OutboundEmail, ReplyJob } from "../src/modules/outbound/types";
import { createComposeRouter } from "../src/routes/emails.compose";
import { createReplyRouter } from "../src/routes/emails.reply";
import { fakeComposeStore } from "./helpers/outboundFakes";

let queue: Debouncer<ReplyJob> | undefined;
afterEach(() => {
  queue?.shutdown();
  queue = undefined;
});

type User = { id: string; emailVerified?: boolean; createdAt?: string };
const VERIFIED: User = { id: "u1", emailVerified: true };

function build(opts: Parameters<typeof fakeComposeStore>[0] = {}, user: User = VERIFIED, send?: Mailer["send"]) {
  const sent: OutboundEmail[] = [];
  const mailer: Mailer = {
    send: (e) => {
      sent.push(e);
      return send ? send(e) : Promise.resolve({ providerMessageId: "pm-1" });
    },
  };
  const fake = fakeComposeStore(opts);
  queue = createReplyQueue({ store: fake.store, mailer });
  const auth = (t: string) => Promise.resolve(t === "good" ? user : null);
  const app = createApp({
    composeRouter: createComposeRouter({ authenticate: auth, store: fake.store, queue, domain: "in.test", minWindowMs: 10 }),
    replyRouter: createReplyRouter({ authenticate: auth, store: fake.store, queue, domain: "in.test", minWindowMs: 10 }),
  });
  return { app, sent, ...fake };
}

const post = (app: ReturnType<typeof createApp>, body: object) =>
  request(app).post("/api/emails/compose").set("Authorization", "Bearer good").send(body);
const good = { to: "friend@gmail.com", subject: "Dinner on Friday?", body: "Are you free?", undoSeconds: 0, idempotencyKey: "compose-0001" };
const firstStatus = (rows: Map<string, { status: string }>) => [...rows.values()][0]?.status;

describe("POST /api/emails/compose", () => {
  it("rejects requests without a session", async () => {
    const { app } = build();
    expect((await request(app).post("/api/emails/compose").send(good)).status).toBe(401);
  });

  it("sends a new email with the thread's reply address and records it", async () => {
    const { app, sent, rows, recorded, threads } = build();
    const res = await post(app, good);
    expect(res.status).toBe(202);
    expect((res.body as { threadId?: string }).threadId).toBeTruthy();
    await vi.waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({
      from: "alex94@in.test",
      to: "friend@gmail.com",
      subject: "Dinner on Friday?",
      replyTo: "alex94+tok1@in.test",
    });
    expect(sent[0]?.inReplyTo).toBeUndefined();
    await vi.waitFor(() => expect(firstStatus(rows)).toBe("sent"));
    expect(recorded).toHaveLength(1);
    expect(threads.size).toBe(1);
  });

  it("needs a confirmed signup email", async () => {
    const { app, sent } = build({}, { id: "u1", emailVerified: false });
    const res = await post(app, good);
    expect(res.status).toBe(403);
    expect((res.body as { code?: string }).code).toBe("unverified");
    expect(sent).toHaveLength(0);
  });

  it("asks the user to set up their address first", async () => {
    expect((await post(build({ username: null }).app, good)).status).toBe(409);
  });

  it("refuses our own domain and bad addresses", async () => {
    const { app } = build();
    expect((await post(app, { ...good, to: "someone@in.test" })).status).toBe(400);
    expect((await post(app, { ...good, to: "not-an-email" })).status).toBe(400);
  });

  it("refuses mail stuffed with links", async () => {
    const { app, sent } = build();
    const body = Array.from({ length: 6 }, (_, i) => `https://deal${i}.example/x`).join(" ");
    const res = await post(app, { ...good, body });
    expect(res.status).toBe(400);
    expect((res.body as { code?: string }).code).toBe("looks_bulk");
    expect(sent).toHaveLength(0);
  });

  it("stops a new account after 5 new emails a day, and allows more after a week", async () => {
    const blocked = build({ used: 5 });
    const res = await post(blocked.app, good);
    expect(res.status).toBe(429);
    expect((res.body as { code?: string }).code).toBe("daily_limit");
    expect(blocked.threads.size).toBe(0);
    expect(blocked.asked[0]?.kind).toBe("compose");

    const old = new Date(Date.now() - 10 * 86_400_000).toISOString();
    expect((await post(build({ used: 5 }, { ...VERIFIED, createdAt: old }).app, good)).status).toBe(202);
  });

  it("sends Cc and Bcc and a named From line", async () => {
    const { app, sent } = build();
    await post(app, { ...good, cc: ["a@x.com"], bcc: ["b@x.com"], fromName: "Alex" });
    await vi.waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({ from: '"Alex" <alex94@in.test>', cc: ["a@x.com"], bcc: ["b@x.com"] });
  });

  it("does not send twice for the same idempotency key", async () => {
    const { app, sent, rows, threads } = build();
    await post(app, good);
    await vi.waitFor(() => expect(firstStatus(rows)).toBe("sent"));
    const again = await post(app, good);
    expect(again.status).toBe(200);
    expect(again.body).toMatchObject({ status: "sent", duplicate: true });
    expect(sent).toHaveLength(1);
    expect(threads.size).toBe(1);
  });

  it("rejects an idempotency key reused with different content", async () => {
    const { app } = build();
    await post(app, { ...good, undoSeconds: 30 });
    expect((await post(app, { ...good, undoSeconds: 30, subject: "Something else" })).status).toBe(409);
  });

  it("undo cancels it and removes the empty thread", async () => {
    const { app, sent, rows, threads, discarded } = build();
    await post(app, { ...good, undoSeconds: 30 });
    const undo = await request(app)
      .post("/api/emails/reply/undo")
      .set("Authorization", "Bearer good")
      .send({ idempotencyKey: good.idempotencyKey });
    expect(undo.status).toBe(200);
    await vi.waitFor(() => expect(discarded).toHaveLength(1));
    expect(firstStatus(rows)).toBe("cancelled");
    expect(sent).toHaveLength(0);
    expect(threads.size).toBe(0);
  });

  it("removes the empty thread when the provider rejects the email", async () => {
    const { app, threads, discarded } = build({}, VERIFIED, () => Promise.reject(new Error("recipient rejected")));
    await post(app, good);
    await vi.waitFor(() => expect(discarded).toHaveLength(1));
    expect(threads.size).toBe(0);
  });
});
