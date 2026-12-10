import { createHash } from "node:crypto";
import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { currentUser, requireAuth, type Authenticator } from "../middleware/auth";
import { buildHeaders } from "../modules/outbound/buildHeaders";
import type { Debouncer } from "../modules/outbound/debouncer";
import { accountAge, dailyCap, looksBulk, MAX_COPIES, WINDOW_MS } from "../modules/outbound/limits";
import { BLOCK_MESSAGES, checkRecipient, cleanCopies, formatFrom } from "../modules/outbound/recipient";
import type { ComposeStore, ReplyJob } from "../modules/outbound/types";

const composeBody = z.object({
  to: z.string().trim().min(3).max(254),
  cc: z.array(z.string().max(254)).max(MAX_COPIES).default([]),
  bcc: z.array(z.string().max(254)).max(MAX_COPIES).default([]),
  subject: z.string().trim().min(1).max(200),
  body: z.string().trim().min(1).max(10_000),
  undoSeconds: z.union([z.literal(0), z.literal(5), z.literal(10), z.literal(30)]).default(10),
  idempotencyKey: z.string().min(8).max(100),
  fromName: z.string().max(80).optional(),
});

const issues = (error: z.ZodError) => error.issues.map((i) => ({ path: i.path.join("."), message: i.message }));
const oneLine = (s: string) => s.replace(/[\r\n]+/g, " ").trim();

export interface ComposeRouteDeps {
  authenticate?: Authenticator;
  store: ComposeStore;
  queue: Debouncer<ReplyJob>;
  domain: string;
  minWindowMs?: number;
}

/**
 * Starts a new conversation (POST /api/emails/compose). Replies to it come back through the
 * thread's reply token, so they land in the same place as any other conversation.
 * Sending a first message is the part spammers want, so it is stricter than replying:
 * a confirmed signup email, a small daily limit for new accounts, few recipients and few links.
 */
export function createComposeRouter({ authenticate, store, queue, domain, minWindowMs = 1500 }: ComposeRouteDeps): Router {
  const router = Router();

  router.use(requireAuth(authenticate));
  router.use(
    rateLimit({
      windowMs: 60_000,
      limit: 10,
      standardHeaders: "draft-7",
      legacyHeaders: false,
      keyGenerator: (_req, res) => currentUser(res).id,
    }),
  );

  router.post("/", async (req, res) => {
    const user = currentUser(res);
    const parsed = composeBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid request", issues: issues(parsed.error) });
      return;
    }
    const { body, undoSeconds, idempotencyKey, fromName } = parsed.data;
    const subject = oneLine(parsed.data.subject);

    if (!user.emailVerified) {
      res.status(403).json({ error: "Confirm your email address before sending mail", code: "unverified" });
      return;
    }
    const username = await store.getUsername(user.id);
    if (!username) {
      res.status(409).json({ error: "Set up your Mailroom address first" });
      return;
    }

    const to = checkRecipient(parsed.data.to, domain);
    if (!to.ok) {
      res.status(400).json({ error: BLOCK_MESSAGES[to.reason], code: to.reason });
      return;
    }
    const copies = cleanCopies(parsed.data, to.email, domain);
    if (!copies.ok) {
      res.status(400).json({ error: `Not a valid Cc or Bcc address: ${copies.bad.slice(0, 80)}` });
      return;
    }
    if (copies.cc.length + copies.bcc.length > MAX_COPIES) {
      res.status(400).json({ error: `At most ${MAX_COPIES} Cc and Bcc addresses in total` });
      return;
    }
    const bulk = looksBulk(body);
    if (bulk) {
      res.status(400).json({ error: bulk, code: "looks_bulk" });
      return;
    }

    const bodyHash = createHash("sha256")
      .update(JSON.stringify({ to: to.email, subject, body, cc: copies.cc, bcc: copies.bcc }))
      .digest("hex");

    // A retry of a request that already exists answers from that request and is never blocked by the limit.
    const existing = await store.findOutbound(user.id, idempotencyKey);
    if (existing) {
      if (existing.bodyHash !== bodyHash) {
        res.status(409).json({ error: "That idempotency key was used with different content" });
        return;
      }
      if (existing.status === "sent" || existing.status === "unknown") {
        res.status(200).json({ status: existing.status, duplicate: true, threadId: existing.threadId });
        return;
      }
      if (existing.status === "pending") {
        res.status(202).json({ status: "pending", duplicate: true, threadId: existing.threadId, idempotencyKey });
        return;
      }
    }

    const cap = dailyCap("compose", accountAge(user.createdAt));
    if (!existing) {
      const used = await store.countOutboundSince(user.id, new Date(Date.now() - WINDOW_MS), "compose");
      if (used >= cap) {
        res.status(429).json({ error: `You can start ${cap} new emails per day. Try again tomorrow.`, code: "daily_limit" });
        return;
      }
    }

    const thread = existing
      ? { threadId: existing.threadId, replyToken: "" }
      : await store.createComposeThread({ userId: user.id, to: to.email, subject });
    const { row, created } = await store.createOutbound({
      userId: user.id,
      threadId: thread.threadId,
      idempotencyKey,
      bodyHash,
      kind: "compose",
    });
    if (!created && !existing) {
      // Two identical requests raced: the other one owns the thread, so drop the empty one made here.
      await store.discardThread(user.id, thread.threadId);
      res.status(200).json({ status: row.status, duplicate: true, threadId: row.threadId });
      return;
    }
    if (!created && row.status !== "pending") await store.markOutbound(row.id, { status: "pending" });

    const ctxToken = thread.replyToken || (await store.getReplyContext(user.id, row.threadId))?.replyToken;
    if (!ctxToken) {
      res.status(500).json({ error: "Could not prepare the reply address" });
      return;
    }
    const headers = buildHeaders({ username, replyToken: ctxToken, domain });
    const job: ReplyJob = {
      requestId: row.id,
      userId: user.id,
      threadId: row.threadId,
      body,
      compose: true,
      email: {
        from: formatFrom(`${username}@${domain}`, fromName),
        to: to.email,
        subject,
        textBody: body,
        replyTo: headers.replyTo,
        ...(copies.cc.length ? { cc: copies.cc } : {}),
        ...(copies.bcc.length ? { bcc: copies.bcc } : {}),
      },
    };

    const result = queue.submit(`${user.id}:${row.threadId}:${bodyHash}`, "REPLY", job, {
      source: req.ip,
      windowMs: Math.max(undoSeconds * 1000, minWindowMs),
    });
    if (result.status === "rejected") {
      res.status(429).json({ error: "Too many duplicate requests" });
      return;
    }
    res.status(202).json({ status: result.status, undoUntil: result.windowEndsAt, idempotencyKey, threadId: row.threadId });
  });

  return router;
}
