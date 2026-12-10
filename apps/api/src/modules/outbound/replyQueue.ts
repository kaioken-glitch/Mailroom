import { logger } from "../../lib/logger";
import { AmbiguousError, Debouncer, type DebounceEvent } from "./debouncer";
import type { Mailer, OutboundStatus, ReplyJob, ReplyStore } from "./types";

export interface QueueDeps {
  /** discardThread is only needed for composed emails: it removes the empty thread of one that never went out. */
  store: ReplyStore & { discardThread?: (userId: string, threadId: string) => Promise<void> };
  mailer: Mailer;
  onEvent?: (event: DebounceEvent) => void;
}

export function createReplyQueue({ store, mailer, onEvent }: QueueDeps): Debouncer<ReplyJob> {
  const dropEmptyThread = async (job: ReplyJob) => {
    try {
      await store.discardThread?.(job.userId, job.threadId);
    } catch (err) {
      logger.warn({ err, requestId: job.requestId }, "Could not remove the empty thread of an unsent email");
    }
  };

  return new Debouncer<ReplyJob>({
    windows: { REPLY: 10_000 },
    maxBuffer: 20,

    execute: async (job) => {
      let providerMessageId: string;
      try {
        ({ providerMessageId } = await mailer.send(job.email));
      } catch (err) {
        const status: OutboundStatus = err instanceof AmbiguousError ? "unknown" : "failed";
        await store
          .markOutbound(job.requestId, { status, error: err instanceof Error ? err.message : "send failed" })
          .catch((e: unknown) => logger.error({ err: e }, "Could not record send failure"));
        // The provider rejected it, so nothing went out: a new conversation has no reason to exist.
        if (job.compose && status === "failed") await dropEmptyThread(job);
        throw err;
      }

      // The email is out. Bookkeeping problems must never trigger a second send.
      try {
        await store.markOutbound(job.requestId, { status: "sent", providerMessageId });
        await store.recordSentMessage({
          userId: job.userId,
          threadId: job.threadId,
          body: job.body,
          providerMessageId,
          inReplyTo: job.email.inReplyTo,
          references: job.email.references,
        });
      } catch (err) {
        logger.error({ err, requestId: job.requestId }, "Reply was sent but bookkeeping failed");
      }
    },

    validate: async (job) => (await store.getOutboundStatus(job.requestId)) === "pending",

    onDiscard: async (jobs, reason) => {
      const status: OutboundStatus = reason === "resolved" ? "duplicate" : reason === "cancelled" ? "cancelled" : "failed";
      await Promise.all(jobs.map((j) => store.markOutbound(j.requestId, { status })));
      if (status === "cancelled") await Promise.all(jobs.filter((j) => j.compose).map(dropEmptyThread));
    },

    onEvent: (event) => {
      logger.info({ event }, "reply queue");
      onEvent?.(event);
    },
  });
}