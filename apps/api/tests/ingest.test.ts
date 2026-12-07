import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { parseInbound } from "../src/modules/ingest/parse";
import { processInbound } from "../src/modules/ingest/processInbound";
import { dkimAuthorValid, isSenderVerified, trustedSpfHeader } from "../src/modules/ingest/senderAuth";
import { createSupabaseIngestStore } from "../src/modules/ingest/ingestStore";
import { createSecurityForwarder } from "../src/modules/notify";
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
  it("accepts Postmark's quoted envelope-from (real Alibaba mail)", () => {
    const spf =
      "pass (service.alibaba.com: Sender is authorized) receiver=p-pm-inbound; identity=mailfrom; " +
      'envelope-from="alisourcepro@service.alibaba.com"; helo=out.aliyun.com; client-ip=47.90.197.133';
    expect(isSenderVerified(spf, "alisourcepro@service.alibaba.com")).toBe(true);
  });
  it("finds the trusted headers when Postmark's own Received hop comes first", () => {
    const headers = [
      { Name: "Received", Value: "by p-pm-inboundg02c-aws-euwest1c.inbound.postmarkapp.com (Postfix, from userid 996) id 1C80A453CA2" },
      { Name: "X-Spam-Tests", Value: "DKIM_SIGNED,DKIM_VALID,DKIM_VALID_AU,\n\tSPF_PASS" },
      { Name: "Received-SPF", Value: SPF_PASS("a@x.com") },
      { Name: "Received", Value: "from out.example.com" },
    ];
    expect(trustedSpfHeader(headers)).toBe(SPF_PASS("a@x.com"));
    expect(dkimAuthorValid(headers)).toBe(true);
  });
  it("ignores an X-Spam-Tests line that sits below the original message's Received hops", () => {
    const forged = [
      { Name: "Received", Value: "from attacker" },
      { Name: "X-Spam-Tests", Value: "DKIM_VALID_AU" },
    ];
    expect(dkimAuthorValid(forged)).toBe(false);
  });
  it("verifies relayed mail signed by the From domain even though SPF belongs to the relay", () => {
    const parsed = parseInbound(
      payload({
        Headers: [
          { Name: "X-Spam-Tests", Value: "DKIM_SIGNED,DKIM_VALID,DKIM_VALID_AU" },
          { Name: "Received-SPF", Value: SPF_PASS("bounce@sendgrid.net") },
          { Name: "Received", Value: "from o1.sendgrid.net" },
        ],
      }),
      DOMAIN,
    );
    expect(parsed.ok && parsed.mail.senderVerified).toBe(true);
  });
  it("lets a valid author DKIM signature outweigh an SPF failure (forwarded mail)", () => {
    const parsed = parseInbound(
      payload({
        Headers: [
          { Name: "X-Spam-Tests", Value: "DKIM_VALID_AU" },
          { Name: "Received-SPF", Value: "Fail envelope-from=a@forwarder.test" },
          { Name: "Received", Value: "from forwarder.test" },
        ],
      }),
      DOMAIN,
    );
    expect(parsed.ok && parsed.mail.senderVerified).toBe(true);
    expect(parsed.ok && parsed.mail.spfFailed).toBe(false);
  });
  it("still blocks an SPF failure that has no valid author DKIM signature", () => {
    const parsed = parseInbound(
      payload({
        Headers: [
          { Name: "Received-SPF", Value: "Fail envelope-from=a@jumia.co.ke" },
          { Name: "Received", Value: "from somewhere" },
        ],
      }),
      DOMAIN,
    );
    expect(parsed.ok && parsed.mail.senderVerified).toBe(false);
    expect(parsed.ok && parsed.mail.spfFailed).toBe(true);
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
  const trustedEmails = new Set<string>();
  const forwards: { messageId: string; status: string; error: string | undefined }[] = [];
  const sent = { count: 0 };
  let messageCounter = 0;
  const store: IngestStore = {
    findUserIdByUsername: (u) => Promise.resolve(u === "alex" ? "user-1" : null),
    findCompaniesByDomains: (_u, domains) =>
      Promise.resolve(domains.includes("jumia.co.ke") ? [{ id: "c1", name: "Jumia", domain: "jumia.co.ke" }] : []),
    hasMessage: () => Promise.resolve(false),
    isTrustedSender: (_u, email) => Promise.resolve(trustedEmails.has(email)),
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
    insertMessage: () => Promise.resolve({ id: `m${++messageCounter}` }),
    touchThread: (_u, id, patch) => {
      const t = threads.find((x) => x.id === id);
      if (t && patch.senderVerified === false) t.verified = false;
      return Promise.resolve();
    },
    recordForward: (_u, messageId, r) => {
      forwards.push({ messageId, status: r.status, error: r.error });
      if (r.status === "sent") sent.count++;
      return Promise.resolve();
    },
    countForwardsSince: () => Promise.resolve(sent.count),
  };
  return { store, threads, inserted, trustedEmails, forwards, sent };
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

describe("trusted senders", () => {
  it("accepts a user-trusted sender whose mail is relayed (SPF not aligned) and links it to the company", async () => {
    const { store, inserted, trustedEmails } = memoryStore();
    trustedEmails.add("support@jumia.co.ke");
    await processInbound({ store }, mail({ providerMessageId: "relayed", senderVerified: false }));
    expect(inserted[0]).toMatchObject({ companyId: "c1", senderVerified: true });
  });

  it("does not trust anyone who was not marked safe", async () => {
    const { store, inserted } = memoryStore();
    await processInbound({ store }, mail({ providerMessageId: "stranger", senderVerified: false }));
    expect(inserted[0]).toMatchObject({ companyId: null, senderVerified: false });
  });

  it("ignores the trust list when SPF explicitly failed (likely forged)", async () => {
    const { store, inserted, trustedEmails } = memoryStore();
    trustedEmails.add("support@jumia.co.ke");
    await processInbound({ store }, mail({ providerMessageId: "forged", senderVerified: false, spfFailed: true }));
    expect(inserted[0]).toMatchObject({ senderVerified: false });
  });

  it("parses an explicit SPF fail as failed, and a missing result as not failed", () => {
    const failed = parseInbound(payload({ Headers: [{ Name: "Received-SPF", Value: "Fail envelope-from=a@evil.example" }] }), DOMAIN);
    const none = parseInbound(payload({ Headers: [] }), DOMAIN);
    expect(failed.ok && failed.mail.spfFailed).toBe(true);
    expect(none.ok && none.mail.spfFailed).toBe(false);
  });
});

describe("security mail forwarding", () => {
  const sec = () => mail({ providerMessageId: "sec", subject: "Your verification code", bodyText: "Your code is 123456" });

  it("calls the forward hook for security mail only", async () => {
    const { store } = memoryStore();
    const seen: string[] = [];
    const onSecurityMail = (i: { mail: ParsedMail }) => (seen.push(i.mail.subject), Promise.resolve());
    await processInbound({ store, onSecurityMail }, sec());
    await processInbound({ store, onSecurityMail }, mail({ providerMessageId: "other" }));
    expect(seen).toEqual(["Your verification code"]);
  });

  it("still stores the mail when the forward fails, and records the failure", async () => {
    const { store, forwards } = memoryStore();
    const r = await processInbound({ store, onSecurityMail: () => Promise.reject(new Error("smtp down")) }, sec());
    expect(r).toMatchObject({ status: "stored", category: "security" });
    expect(forwards).toEqual([{ messageId: "m1", status: "failed", error: "smtp down" }]);
  });

  it("forwards the full text for a verified sender and records it as sent", async () => {
    const { store, forwards } = memoryStore();
    const modes: string[] = [];
    await processInbound({ store, onSecurityMail: (i) => (modes.push(i.mode), Promise.resolve()) }, sec());
    expect(modes).toEqual(["full"]);
    expect(forwards).toMatchObject([{ status: "sent" }]);
  });

  it("sends only a short alert for an unverified sender", async () => {
    const { store, forwards } = memoryStore();
    const modes: string[] = [];
    await processInbound({ store, onSecurityMail: (i) => (modes.push(i.mode), Promise.resolve()) }, { ...sec(), senderVerified: false });
    expect(modes).toEqual(["alert"]);
    expect(forwards).toMatchObject([{ status: "sent" }]);
  });

  it("does not forward at all when SPF failed, but still stores the mail", async () => {
    const { store, forwards } = memoryStore();
    let called = false;
    const r = await processInbound(
      { store, onSecurityMail: () => ((called = true), Promise.resolve()) },
      { ...sec(), senderVerified: false, spfFailed: true },
    );
    expect(r).toMatchObject({ status: "stored", category: "security" });
    expect(called).toBe(false);
    expect(forwards).toMatchObject([{ status: "blocked_spf" }]);
  });

  it("stops forwarding after 10 successful forwards in an hour", async () => {
    const { store, forwards, sent } = memoryStore();
    sent.count = 10;
    let called = false;
    const r = await processInbound({ store, onSecurityMail: () => ((called = true), Promise.resolve()) }, sec());
    expect(r).toMatchObject({ status: "stored", category: "security" });
    expect(called).toBe(false);
    expect(forwards).toMatchObject([{ status: "rate_limited" }]);
  });

  describe("forwarder", () => {
    const sentMail: { to: string; subject: string; textBody: string }[] = [];
    const forward = createSecurityForwarder({
      mailer: { send: (e) => (sentMail.push(e), Promise.resolve({ providerMessageId: "x" })) },
      resolveEmail: (u) => Promise.resolve(u === "user-1" ? "me@gmail.com" : null),
      from: "security@in.example.com",
    });

    it("full mode sends the message text as plain text to the user's address", async () => {
      sentMail.length = 0;
      await forward({ userId: "user-1", mail: sec(), mode: "full" });
      expect(sentMail).toHaveLength(1);
      expect(sentMail[0]).toMatchObject({ to: "me@gmail.com" });
      expect(sentMail[0]?.textBody).toContain("Your code is 123456");
    });

    it("alert mode says the sender could not be confirmed and leaves out the message text", async () => {
      sentMail.length = 0;
      await forward({ userId: "user-1", mail: { ...sec(), senderVerified: false }, mode: "alert" });
      expect(sentMail).toHaveLength(1);
      expect(sentMail[0]?.subject).toContain("Unverified");
      expect(sentMail[0]?.textBody).toContain("could not confirm who sent");
      expect(sentMail[0]?.textBody).not.toContain("123456");
    });

    it("throws when the user has no forward address, so the failure gets recorded", async () => {
      await expect(forward({ userId: "nobody", mail: sec(), mode: "full" })).rejects.toThrow("no_forward_address");
    });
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