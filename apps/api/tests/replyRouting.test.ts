import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app";
import type { Debouncer } from "../src/modules/outbound/debouncer";
import { createReplyQueue } from "../src/modules/outbound/replyQueue";
import type { Mailer, OutboundEmail, ReplyJob } from "../src/modules/outbound/types";
import { createReplyRouter } from "../src/routes/emails.reply";
import { fakeComposeStore, T1 } from "./helpers/outboundFakes";

let queue: Debouncer<ReplyJob> | undefined;
afterEach(() => {
  queue?.shutdown();
  queue = undefined;
});

function build(opts: Parameters<typeof fakeComposeStore>[0] = {}, user: { id: string; createdAt?: string } = { id: "u1" }) {
  const sent: OutboundEmail[] = [];
  const mailer: Mailer = {
    send: (e) => {
      sent.push(e);
      return Promise.resolve({ providerMessageId: "pm-1" });
    },
  };
  const fake = fakeComposeStore(opts);
  queue = createReplyQueue({ store: fake.store, mailer });
  const router = createReplyRouter({
    authenticate: (t) => Promise.resolve(t === "good" ? user : null),
    store: fake.store,
    queue,
    domain: "in.test",
    minWindowMs: 10,
  });
  return { app: createApp({ replyRouter: router }), sent, ...fake };
}

const post = (app: ReturnType<typeof createApp>, body: object) =>
  request(app).post("/api/emails/reply").set("Authorization", "Bearer good").send(body);
const good = { threadId: T1, body: "Where is my parcel?", undoSeconds: 0, idempotencyKey: "key-00000001" };

describe("reply recipient", () => {
  it("answers at the Reply-To address the latest message asked for", async () => {
    const { app, sent } = build({ senderEmail: "noreply@shop.example", replyAddress: "care@helpdesk.example" });
    expect((await post(app, good)).status).toBe(202);
    await vi.waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]?.to).toBe("care@helpdesk.example");
  });

  it("still works on older threads that only know the sender", async () => {
    const { app, sent } = build({ senderEmail: "support@jumia.co.ke" });
    await post(app, good);
    await vi.waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]?.to).toBe("support@jumia.co.ke");
  });

  it("refuses a no-reply sender and sends nothing", async () => {
    const { app, sent, rows } = build({ senderEmail: "noreply@shop.example", replyAddress: "noreply@shop.example" });
    const res = await post(app, good);
    expect(res.status).toBe(409);
    expect(res.body).toMatchObject({ error: "This sender doesn't accept replies", code: "no_reply" });
    expect(sent).toHaveLength(0);
    expect(rows.size).toBe(0);
  });

  it("refuses to write to an address on the app's own domain", async () => {
    const { app } = build({ replyAddress: "alex94@in.test" });
    const res = await post(app, good);
    expect(res.status).toBe(409);
    expect(res.body).toMatchObject({ code: "own_domain" });
  });
});

describe("reply Cc, Bcc and display name", () => {
  it("sends copies and a named From line", async () => {
    const { app, sent } = build();
    const res = await post(app, { ...good, cc: ["Boss@Work.com"], bcc: ["me@gmail.com"], fromName: "Alex Mwangi" });
    expect(res.status).toBe(202);
    await vi.waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({ from: '"Alex Mwangi" <alex94@in.test>', cc: ["boss@work.com"], bcc: ["me@gmail.com"] });
  });

  it("rejects a bad Cc address and too many copies", async () => {
    const { app } = build();
    expect((await post(app, { ...good, cc: ["nope"] })).status).toBe(400);
    const many = Array.from({ length: 4 }, (_, i) => `c${i}@x.com`);
    expect((await post(app, { ...good, cc: many, bcc: many.map((a) => `b${a}`) })).status).toBe(400);
  });

  it("ties the idempotency key to the copy list", async () => {
    const { app } = build();
    await post(app, { ...good, undoSeconds: 30, cc: ["a@x.com"] });
    const again = await post(app, { ...good, undoSeconds: 30, cc: ["b@x.com"] });
    expect(again.status).toBe(409);
  });
});

describe("reply daily limit", () => {
  it("stops a new account at 30 replies a day", async () => {
    const { app, sent, asked } = build({ used: 30 });
    const res = await post(app, good);
    expect(res.status).toBe(429);
    expect(res.body).toMatchObject({ code: "daily_limit" });
    expect(sent).toHaveLength(0);
    expect(asked[0]?.kind).toBe("reply");
  });

  it("allows more once the account is a week old", async () => {
    const old = new Date(Date.now() - 10 * 86_400_000).toISOString();
    const { app } = build({ used: 30 }, { id: "u1", createdAt: old });
    expect((await post(app, good)).status).toBe(202);
  });

  it("never blocks the retry of a request that already exists", async () => {
    const first = build({ used: 29 });
    await post(first.app, { ...good, undoSeconds: 30 });
    // Same store and key, but now the user is over the limit: the retry must still be answered.
    const sent: OutboundEmail[] = [];
    const over = fakeComposeStore({ used: 99 });
    over.rows.set("u1:key-00000001", { id: "r1", threadId: T1, status: "sent", bodyHash: "x" });
    const mailer: Mailer = { send: (e) => (sent.push(e), Promise.resolve({ providerMessageId: "pm" })) };
    queue?.shutdown();
    queue = createReplyQueue({ store: over.store, mailer });
    const app = createApp({
      replyRouter: createReplyRouter({ authenticate: () => Promise.resolve({ id: "u1" }), store: over.store, queue, domain: "in.test", minWindowMs: 10 }),
    });
    const res = await request(app).post("/api/emails/reply").set("Authorization", "Bearer good").send({ ...good, body: "Where is my parcel?" });
    // The stored hash differs, so this is the "different content" conflict, not the daily limit.
    expect(res.status).toBe(409);
    expect((res.body as { code?: string }).code).not.toBe("daily_limit");
  });
});
