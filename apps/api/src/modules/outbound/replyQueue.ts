import { logger } from "../../lib/logger";
import { AmbiguousError, Debouncer, type DebounceEvent } from "./debouncer";
import type { Mailer, OutboundStatus, ReplyJob, ReplyStore } from "./types";

export interface QueueDeps {
  store: ReplyStore;
  mailer: Mailer;
  onEvent?: (event: DebounceEvent) => void;
}

export function createReplyQueue({ store, mailer, onEvent }: QueueDeps): Debouncer<ReplyJob> {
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
    },

    onEvent: (event) => {
      logger.info({ event }, "reply queue");
      onEvent?.(event);
    },
  });
}