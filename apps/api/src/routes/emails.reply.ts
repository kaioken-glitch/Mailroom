import { createHash } from "node:crypto";
import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { currentUser, requireAuth, type Authenticator } from "../middleware/auth";
import { buildHeaders, replySubject } from "../modules/outbound/buildHeaders";
import type { Debouncer } from "../modules/outbound/debouncer";
import { accountAge, dailyCap, MAX_COPIES, WINDOW_MS } from "../modules/outbound/limits";
import { BLOCK_MESSAGES, checkRecipient, cleanCopies, formatFrom } from "../modules/outbound/recipient";
import type { ReplyJob, ReplyStore } from "../modules/outbound/types";

const replyBody = z.object({
  threadId: z.string().uuid(),
  body: z.string().trim().min(1).max(10_000),
  undoSeconds: z.union([z.literal(0), z.literal(5), z.literal(10), z.literal(30)]).default(10),
  idempotencyKey: z.string().min(8).max(100),
  cc: z.array(z.string().max(254)).max(MAX_COPIES).default([]),
  bcc: z.array(z.string().max(254)).max(MAX_COPIES).default([]),
  /** Shown on the From line, e.g. "Alex Mwangi" <alex94@in.example.com>. */
  fromName: z.string().max(80).optional(),
});
const undoBody = z.object({ idempotencyKey: z.string().min(8).max(100) });

const issues = (error: z.ZodError) => error.issues.map((i) => ({ path: i.path.join("."), message: i.message }));
const queueId = (userId: string, threadId: string, bodyHash: string) => `${userId}:${threadId}:${bodyHash}`;

export interface ReplyRouteDeps {
  authenticate?: Authenticator;
  store: ReplyStore;
  queue: Debouncer<ReplyJob>;
  domain: string;
  /** Even with Undo send off, hold briefly so a double click is absorbed. */
  minWindowMs?: number;
}

export function createReplyRouter({ authenticate, store, queue, domain, minWindowMs = 1500 }: ReplyRouteDeps): Router {
  const router = Router();

  router.use(requireAuth(authenticate));
  router.use(
    rateLimit({
      windowMs: 60_000,
      limit: 20,
      standardHeaders: "draft-7",
      legacyHeaders: false,
      keyGenerator: (_req, res) => currentUser(res).id,
    }),
  );

  router.post("/", async (req, res) => {
    const user = currentUser(res);
    const parsed = replyBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid request", issues: issues(parsed.error) });
      return;
    }
    const { threadId, body, undoSeconds, idempotencyKey, fromName } = parsed.data;

    const ctx = await store.getReplyContext(user.id, threadId);
    if (!ctx) {
      res.status(404).json({ error: "Thread not found" });
      return;
    }
    if (!ctx.username) {
      res.status(409).json({ error: "Set up your Mailroom address first" });
      return;
    }

    // Answer where the latest message asked for answers (its Reply-To), not just the first sender's From line.
    const target = checkRecipient(ctx.replyAddress ?? ctx.senderEmail, domain);
    if (!target.ok) {
      res.status(409).json({ error: BLOCK_MESSAGES[target.reason], code: target.reason });
      return;
    }
    const copies = cleanCopies(parsed.data, target.email, domain);
    if (!copies.ok) {
      res.status(400).json({ error: `Not a valid Cc or Bcc address: ${copies.bad.slice(0, 80)}` });
      return;
    }
    if (copies.cc.length + copies.bcc.length > MAX_COPIES) {
      res.status(400).json({ error: `At most ${MAX_COPIES} Cc and Bcc addresses in total` });
      return;
    }

    // Changing the Cc/Bcc list changes the request, so it is part of what the idempotency key is tied to.
    const hashed = copies.cc.length || copies.bcc.length ? JSON.stringify({ body, cc: copies.cc, bcc: copies.bcc }) : body;
    const bodyHash = createHash("sha256").update(hashed).digest("hex");

    // A retry of a request that already exists is never blocked by the daily limit.
    if (!(await store.findOutbound(user.id, idempotencyKey))) {
      const cap = dailyCap("reply", accountAge(user.createdAt));
      const used = await store.countOutboundSince(user.id, new Date(Date.now() - WINDOW_MS), "reply");
      if (used >= cap) {
        res.status(429).json({ error: `Daily reply limit reached (${cap}). Try again tomorrow.`, code: "daily_limit" });
        return;
      }
    }
    const { row, created } = await store.createOutbound({ userId: user.id, threadId, idempotencyKey, bodyHash, kind: "reply" });

    if (!created) {
      if (row.bodyHash !== bodyHash) {
        res.status(409).json({ error: "That idempotency key was used with different content" });
        return;
      }
      if (row.status === "sent" || row.status === "unknown") {
        res.status(200).json({ status: row.status, duplicate: true });
        return;
      }
      if (row.status !== "pending") await store.markOutbound(row.id, { status: "pending" });
    }

    const headers = buildHeaders({
      lastMessageId: ctx.lastMessageId,
      lastReferences: ctx.lastReferences,
      username: ctx.username,
      replyToken: ctx.replyToken,
      domain,
    });
    const job: ReplyJob = {
      requestId: row.id,
      userId: user.id,
      threadId,
      body,
      email: {
        from: formatFrom(`${ctx.username}@${domain}`, fromName),
        to: target.email,
        subject: replySubject(ctx.subject),
        textBody: body,
        replyTo: headers.replyTo,
        inReplyTo: headers.inReplyTo,
        references: headers.references,
        ...(copies.cc.length ? { cc: copies.cc } : {}),
        ...(copies.bcc.length ? { bcc: copies.bcc } : {}),
      },
    };

    const result = queue.submit(queueId(user.id, threadId, bodyHash), "REPLY", job, {
      source: req.ip,
      windowMs: Math.max(undoSeconds * 1000, minWindowMs),
    });
    if (result.status === "rejected") {
      res.status(429).json({ error: "Too many duplicate requests" });
      return;
    }
    res.status(202).json({ status: result.status, undoUntil: result.windowEndsAt, idempotencyKey });
  });

  router.post("/undo", async (req, res) => {
    const user = currentUser(res);
    const parsed = undoBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid request", issues: issues(parsed.error) });
      return;
    }

    const row = await store.findOutbound(user.id, parsed.data.idempotencyKey);
    if (!row) {
      res.status(404).json({ error: "Reply not found" });
      return;
    }
    if (row.status === "sent" || row.status === "unknown") {
      res.status(409).json({ error: "Too late, the reply was already sent" });
      return;
    }
    if (row.status !== "pending") {
      res.status(200).json({ cancelled: true });
      return;
    }

    const id = queueId(user.id, row.threadId, row.bodyHash);
    if (queue.cancel(id, "REPLY")) {
      res.status(200).json({ cancelled: true });
      return;
    }
    if (queue.snapshot().some((s) => s.key === `${id}:REPLY`)) {
      res.status(409).json({ error: "Too late, the reply is being sent" });
      return;
    }
    // Pending in the database but not in memory: the server restarted, so it will never send.
    await store.markOutbound(row.id, { status: "cancelled" });
    res.status(200).json({ cancelled: true });
  });

  return router;
}