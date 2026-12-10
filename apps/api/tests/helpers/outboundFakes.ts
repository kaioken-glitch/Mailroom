import type { ComposeStore, OutboundRow, ReplyContext, SentMessageInput } from "../../src/modules/outbound/types";

export const T1 = "11111111-1111-4111-8111-111111111111";

interface Options {
  username?: string | null;
  senderEmail?: string;
  replyAddress?: string | null;
  /** How many sends of any kind count against the daily limit already. */
  used?: number;
}

/** An in-memory store for the reply and compose routes. */
export function fakeComposeStore(opts: Options = {}) {
  const rows = new Map<string, OutboundRow & { kind?: string }>();
  const recorded: SentMessageInput[] = [];
  const threads = new Map<string, { to: string; subject: string; token: string }>();
  const discarded: string[] = [];
  const asked: { kind: string; since: Date }[] = [];

  const ctx: ReplyContext = {
    threadId: T1,
    subject: "Refund #4821",
    senderEmail: opts.senderEmail ?? "support@jumia.co.ke",
    replyToken: "abc123def456",
    username: opts.username === undefined ? "alex94" : opts.username,
    lastMessageId: "m3@jumia.co.ke",
    lastReferences: "<m1@jumia.co.ke> <m2@jumia.co.ke>",
    ...(opts.replyAddress !== undefined ? { replyAddress: opts.replyAddress } : {}),
  };
  const byId = (id: string) => [...rows.values()].find((r) => r.id === id);

  const store: ComposeStore = {
    getReplyContext: (userId, threadId) => {
      if (userId !== "u1") return Promise.resolve(null);
      if (threadId === T1) return Promise.resolve(ctx);
      const t = threads.get(threadId);
      return Promise.resolve(
        t ? { threadId, subject: t.subject, senderEmail: t.to, replyToken: t.token, username: ctx.username } : null,
      );
    },
    createOutbound: ({ userId, threadId, idempotencyKey, bodyHash, kind }) => {
      const k = `${userId}:${idempotencyKey}`;
      const found = rows.get(k);
      if (found) return Promise.resolve({ row: found, created: false });
      const row = { id: `r${rows.size + 1}`, threadId, status: "pending" as const, bodyHash, kind };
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
    countOutboundSince: (_u, since, kind) => {
      asked.push({ kind, since });
      return Promise.resolve(opts.used ?? 0);
    },
    getUsername: () => Promise.resolve(ctx.username),
    createComposeThread: ({ to, subject }) => {
      const threadId = `33333333-3333-4333-8333-${String(threads.size + 1).padStart(12, "0")}`;
      threads.set(threadId, { to, subject, token: `tok${threads.size + 1}` });
      return Promise.resolve({ threadId, replyToken: `tok${threads.size}` });
    },
    discardThread: (_u, threadId) => {
      discarded.push(threadId);
      threads.delete(threadId);
      return Promise.resolve();
    },
  };
  return { store, rows, recorded, threads, discarded, asked };
}
