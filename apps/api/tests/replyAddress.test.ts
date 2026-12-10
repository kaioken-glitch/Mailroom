import { describe, expect, it } from "vitest";
import { parseInbound } from "../src/modules/ingest/parse";
import { processInbound } from "../src/modules/ingest/processInbound";
import type { IngestStore, NewThread, ThreadRef } from "../src/modules/ingest/types";

const DOMAIN = "in.example.com";
const SPF_PASS = "Pass (sender SPF authorized) identity=mailfrom; envelope-from=care@shop.example; receiver=x";

const payload = (over: Record<string, unknown> = {}, verified = true) => ({
  MessageID: `pm-${Math.random()}`,
  From: "noreply@shop.example",
  FromFull: { Email: "noreply@shop.example", Name: "Shop" },
  OriginalRecipient: `alex@${DOMAIN}`,
  ToFull: [{ Email: `alex@${DOMAIN}` }],
  Subject: "Your order #1042 has shipped",
  TextBody: "Track it here.",
  Headers: verified
    ? [
        { Name: "Received-SPF", Value: SPF_PASS.replace("care@", "noreply@") },
        { Name: "Received", Value: "from mx.shop.example" },
      ]
    : [{ Name: "Received", Value: "from mx.attacker.example" }],
  ...over,
});

function fakeStore(existing?: ThreadRef) {
  const threads: NewThread[] = [];
  const touches: { replyAddress?: string; senderVerified?: false }[] = [];
  const store: IngestStore = {
    findUserIdByUsername: () => Promise.resolve("user-1"),
    findCompaniesByDomains: () => Promise.resolve([]),
    hasMessage: () => Promise.resolve(false),
    isTrustedSender: () => Promise.resolve(false),
    findThreadByToken: () => Promise.resolve(existing ?? null),
    findThreadByMessageIds: () => Promise.resolve(null),
    findRecentThread: () => Promise.resolve(null),
    insertThread: (t) => {
      threads.push(t);
      return Promise.resolve({ id: "t1", category: t.category });
    },
    insertMessage: () => Promise.resolve({ id: "m1" }),
    touchThread: (_u, _id, patch) => {
      touches.push({ ...(patch.replyAddress ? { replyAddress: patch.replyAddress } : {}), ...(patch.senderVerified === false ? { senderVerified: false as const } : {}) });
      return Promise.resolve();
    },
    recordForward: () => Promise.resolve(),
    countForwardsSince: () => Promise.resolve(0),
  };
  return { store, threads, touches };
}

const parse = (p: object) => {
  const r = parseInbound(p, DOMAIN);
  if (!r.ok) throw new Error(r.reason);
  return r.mail;
};

describe("Reply-To on inbound mail", () => {
  it("reads Reply-To from the Postmark field, or from the header", () => {
    expect(parse(payload({ ReplyTo: "Care <care@help.shop.example>" })).replyTo).toBe("care@help.shop.example");
    expect(parse(payload({ Headers: [{ Name: "Reply-To", Value: "care@help.shop.example" }] })).replyTo).toBe("care@help.shop.example");
    expect(parse(payload()).replyTo).toBeNull();
  });

  it("starts a thread that answers at Reply-To when the sender is no-reply", async () => {
    const { store, threads } = fakeStore();
    await processInbound({ store }, parse(payload({ ReplyTo: "care@help.shop.example" })));
    expect(threads[0]?.replyAddress).toBe("care@help.shop.example");
  });

  it("keeps the no-reply From as the reply address when nothing better exists", async () => {
    const { store, threads } = fakeStore();
    await processInbound({ store }, parse(payload()));
    expect(threads[0]?.replyAddress).toBe("noreply@shop.example");
  });

  it("updates the reply address on a verified mail in an existing thread", async () => {
    const { store, touches } = fakeStore({ id: "t1", category: "update" });
    const mail = parse(payload({ OriginalRecipient: `alex+tok@${DOMAIN}`, ReplyTo: "care@help.shop.example" }));
    await processInbound({ store }, mail);
    expect(touches[0]?.replyAddress).toBe("care@help.shop.example");
  });

  it("never lets an unverified mail redirect an existing conversation", async () => {
    const { store, touches } = fakeStore({ id: "t1", category: "update" });
    const mail = parse(payload({ OriginalRecipient: `alex+tok@${DOMAIN}`, ReplyTo: "attacker@evil.example" }, false));
    await processInbound({ store }, mail);
    expect(touches[0]?.replyAddress).toBeUndefined();
    expect(touches[0]?.senderVerified).toBe(false);
  });
});

describe("link checks are wired through the webhook", () => {
  it("passes onLinks from the route to processInbound", async () => {
    const { default: request } = await import("supertest");
    const { default: express } = await import("express");
    const { createInboundRouter } = await import("../src/routes/webhooks.inbound");
    const { store } = fakeStore();
    const calls: string[] = [];
    const app = express();
    app.use(
      "/hook",
      createInboundRouter({
        store,
        domain: DOMAIN,
        user: "u",
        pass: "p",
        onLinks: (job) => {
          calls.push(job.threadId);
          return Promise.resolve();
        },
      }),
    );
    const res = await request(app)
      .post("/hook")
      .auth("u", "p")
      .send(payload({ Subject: "Your verification code", TextBody: "Your code is 123456. Confirm at https://shop.example/c" }));
    expect(res.status).toBe(200);
    await new Promise((r) => setTimeout(r, 20));
    expect(calls).toEqual(["t1"]);
  });
});
