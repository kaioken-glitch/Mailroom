import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { parseInbound } from "../src/modules/ingest/parse";
import { processInbound } from "../src/modules/ingest/processInbound";
import { isSenderVerified, trustedSpfHeader } from "../src/modules/ingest/senderAuth";
import { createSupabaseIngestStore } from "../src/modules/ingest/ingestStore";
import type { IngestStore, NewThread, ParsedMail, ThreadRef } from "../src/modules/ingest/types";
import { createInboundRouter } from "../src/routes/webhooks.inbound";

const DOMAIN = "in.example.com";
const SPF_PASS = (envelope: string) =>
  `Pass (sender SPF authorized) identity=mailfrom; client-ip=1.2.3.4; helo=mx.test; envelope-from=${envelope}; receiver=inbound.test`;

const payload = (over: Record<string, unknown> = {}) => ({
  MessageID: "pm-1",
  From: "support@jumia.co.ke",
  FromFull: { Email: "support@jumia.co.ke", Name: "Jumia Care" },
  OriginalRecipient: `alex@${DOMAIN}`,
  ToFull: [{ Email: `alex@${DOMAIN}` }],
  Subject: "Refund #4821",
  TextBody: "Please confirm your number.",
  Headers: [
    { Name: "Received-SPF", Value: SPF_PASS("support@jumia.co.ke") },
    { Name: "Received", Value: "from mx.jumia.co.ke" },
    { Name: "Message-ID", Value: "<abc@jumia.co.ke>" },
  ],
  ...over,
});

describe("sender verification", () => {
  it("accepts SPF pass when the checked domain matches From", () => {
    expect(isSenderVerified(SPF_PASS("bounce@mail.jumia.co.ke"), "support@jumia.co.ke")).toBe(true);
  });
  it("rejects SPF pass for an unrelated domain (attacker's own domain passes SPF)", () => {
    expect(isSenderVerified(SPF_PASS("me@evil.example"), "support@jumia.co.ke")).toBe(false);
  });
  it("rejects fail, softfail, none and missing results", () => {
    for (const v of ["Fail (nope) envelope-from=a@jumia.co.ke", "SoftFail envelope-from=a@jumia.co.ke", "None", null]) {
      expect(isSenderVerified(v, "a@jumia.co.ke")).toBe(false);
    }
  });
  it("ignores a Received-SPF line that sits below the original message's own Received hops", () => {
    const forged = [
      { Name: "Received", Value: "from attacker" },
      { Name: "Received-SPF", Value: SPF_PASS("support@jumia.co.ke") },
    ];
    expect(trustedSpfHeader(forged)).toBeNull();
  });
  it("uses the first Received-SPF when it comes before any Received header", () => {
    const headers = [
      { Name: "Received-SPF", Value: "Fail envelope-from=a@x.com" },
      { Name: "Received-SPF", Value: SPF_PASS("a@x.com") },
      { Name: "Received", Value: "from somewhere" },
    ];
    expect(trustedSpfHeader(headers)).toBe("Fail envelope-from=a@x.com");
  });
  it("marks parsed mail verified or not", () => {
    const ok = parseInbound(payload(), DOMAIN);
    const forged = parseInbound(payload({ Headers: [{ Name: "Received", Value: "x" }] }), DOMAIN);
    expect(ok.ok && ok.mail.senderVerified).toBe(true);
    expect(forged.ok && forged.mail.senderVerified).toBe(false);
  });
  it("keeps safe email markup while stripping executable content and blocking remote images", () => {
    const parsed = parseInbound(
      payload({
        HtmlBody:
          '<div><img src="https://mail.example/logo.png" alt="Company logo" onerror="alert(1)">' +
          '<a href="https://example.com/sign-in" style="color:#fff;background-color:#123456;padding:12px 24px">Sign in</a>' +
          '<script>alert(1)</script><form><input value="unsafe"></form></div>',
      }),
      DOMAIN,
    );

    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.mail.bodyHtml).toContain('data-remote-src="https://mail.example/logo.png"');
    expect(parsed.mail.bodyHtml).toContain('alt="Company logo"');
    expect(parsed.mail.bodyHtml).toContain('href="https://example.com/sign-in"');
    expect(parsed.mail.bodyHtml).toContain('target="_blank"');
    expect(parsed.mail.bodyHtml).toContain("padding:12px 24px");
    expect(parsed.mail.bodyHtml).not.toContain("onerror");
    expect(parsed.mail.bodyHtml).not.toContain("<script");
    expect(parsed.mail.bodyHtml).not.toContain("<form");
    expect(parsed.mail.bodyHtml).not.toContain("<input");
  });
});

describe("recipient parsing", () => {
  const recipient = (to: string) => {
    const r = parseInbound(payload({ OriginalRecipient: to, ToFull: [{ Email: to }] }), DOMAIN);
    return r.ok ? r.mail.recipient : "bad";
  };
  it("accepts a normal address and a reply-token address, lower-cased", () => {
    expect(recipient(`Alex@${DOMAIN}`)).toEqual({ username: "alex", token: null });
    expect(recipient(`alex+a1b2c3@${DOMAIN}`)).toEqual({ username: "alex", token: "a1b2c3" });
  });
  it("drops wildcard and malformed local parts instead of passing them to a query", () => {
    for (const bad of ["%", "j%", "a%c", "al", "-alex", "al ex", "a*b"]) {
      expect(recipient(`${bad}@${DOMAIN}`)).toBeNull();
    }
  });
});

describe("username lookup", () => {
  it("matches exactly (eq) on the lower-cased name, never with a pattern", async () => {
    const calls: [string, ...unknown[]][] = [];
    const chain: Record<string, unknown> = {
      select: (...a: unknown[]) => (calls.push(["select", ...a]), chain),
      eq: (...a: unknown[]) => (calls.push(["eq", ...a]), chain),
      maybeSingle: () => Promise.resolve({ data: { id: "u1" }, error: null }),
    };
    // no ilike on the fake: calling it would throw
    const sb = { from: () => chain } as never;
    const id = await createSupabaseIngestStore(sb).findUserIdByUsername("Alex");
    expect(id).toBe("u1");
    expect(calls).toContainEqual(["eq", "username", "alex"]);
  });
});

function memoryStore() {
  const threads: (ThreadRef & { userId: string; senderDomain: string; normalizedSubject: string; verified: boolean | null; companyId: string | null })[] = [];
  const inserted: NewThread[] = [];
  const store: IngestStore = {
    findUserIdByUsername: (u) => Promise.resolve(u === "alex" ? "user-1" : null),
    findCompaniesByDomains: (_u, domains) =>
      Promise.resolve(domains.includes("jumia.co.ke") ? [{ id: "c1", name: "Jumia", domain: "jumia.co.ke" }] : []),
    hasMessage: () => Promise.resolve(false),
    findThreadByToken: (u, token) => Promise.resolve(threads.find((t) => t.userId === u && t.id === `tok:${token}`) ?? null),
    findThreadByMessageIds: () => Promise.resolve(null),
    findRecentThread: ({ userId, senderDomain, normalizedSubject }) =>
      Promise.resolve(threads.find((t) => t.userId === userId && t.senderDomain === senderDomain && t.normalizedSubject === normalizedSubject) ?? null),
    insertThread: (t) => {
      inserted.push(t);
      const ref = { id: `t${threads.length + 1}`, category: t.category, userId: t.userId, senderDomain: t.senderDomain, normalizedSubject: t.normalizedSubject, verified: t.senderVerified, companyId: t.companyId };
      threads.push(ref);
      return Promise.resolve(ref);
    },
    insertMessage: () => Promise.resolve(true),
    touchThread: (_u, id, patch) => {
      const t = threads.find((x) => x.id === id);
      if (t && patch.senderVerified === false) t.verified = false;
      return Promise.resolve();
    },
  };
  return { store, threads, inserted };
}

const mail = (over: Partial<ParsedMail> = {}): ParsedMail => {
  const r = parseInbound(payload(), DOMAIN);
  if (!r.ok) throw new Error("fixture");
  return { ...r.mail, ...over };
};

describe("processInbound with unverified senders", () => {
  it("a verified company mail joins the existing thread by domain and subject", async () => {
    const { store, threads } = memoryStore();
    await processInbound({ store }, mail({ providerMessageId: "a" }));
    const again = await processInbound({ store }, mail({ providerMessageId: "b" }));
    expect(again).toMatchObject({ status: "stored", newThread: false });
    expect(threads).toHaveLength(1);
    expect(threads[0]?.companyId).toBe("c1");
  });

  it("a forged mail with the same domain and subject does NOT join the real thread or borrow the company", async () => {
    const { store, threads, inserted } = memoryStore();
    await processInbound({ store }, mail({ providerMessageId: "real" }));
    const forged = await processInbound({ store }, mail({ providerMessageId: "forged", senderVerified: false }));
    expect(forged).toMatchObject({ status: "stored", newThread: true });
    expect(threads).toHaveLength(2);
    expect(inserted[1]).toMatchObject({ companyId: null, senderVerified: false });
    expect(threads[0]?.verified).toBe(true);
  });

  it("an unverified mail that carries the reply token still lands in the thread, and marks it unverified", async () => {
    const { store, threads } = memoryStore();
    await processInbound({ store }, mail({ providerMessageId: "real" }));
    const first = threads[0];
    if (first) first.id = "tok:abc123";
    const r = await processInbound(
      { store },
      mail({ providerMessageId: "via-zendesk", senderVerified: false, recipient: { username: "alex", token: "abc123" } }),
    );
    expect(r).toMatchObject({ status: "stored", newThread: false });
    expect(threads[0]?.verified).toBe(false);
  });
});

describe("inbound webhook brute-force limit", () => {
  const app = () => {
    const { store } = memoryStore();
    const a = express();
    a.set("trust proxy", 1);
    a.use("/hook", createInboundRouter({ store, domain: DOMAIN, user: "pm", pass: "correct-horse-battery-staple-1" }));
    return a;
  };
  const basic = (u: string, p: string) => `Basic ${Buffer.from(`${u}:${p}`).toString("base64")}`;

  it("cuts off password guessing after 20 failures", async () => {
    const a = app();
    for (let i = 0; i < 20; i++) {
      expect((await request(a).post("/hook").set("Authorization", basic("pm", `guess-${i}`)).send({})).status).toBe(401);
    }
    expect((await request(a).post("/hook").set("Authorization", basic("pm", "guess-21")).send({})).status).toBe(429);
  });

  it("does not count successful deliveries against the limit", async () => {
    const a = app();
    for (let i = 0; i < 30; i++) {
      const res = await request(a).post("/hook").set("Authorization", basic("pm", "correct-horse-battery-staple-1")).send(payload({ MessageID: `m${i}` }));
      expect(res.status).toBe(200);
    }
  });
});
