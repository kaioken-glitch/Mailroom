import express, { Router } from "express";
import { logger } from "../lib/logger";
import { verifyWebhook } from "../middleware/verifyWebhook";
import { parseInbound } from "../modules/ingest/parse";
import { processInbound } from "../modules/ingest/processInbound";
import type { IngestStore } from "../modules/ingest/types";

export interface InboundRouteDeps {
  store: IngestStore;
  domain: string;
  user: string;
  pass: string;
}

export function createInboundRouter({ store, domain, user, pass }: InboundRouteDeps): Router {
  const router = Router();

  // Auth first, then the body: emails with attachments are big, so this route has its own larger limit.
  router.use(verifyWebhook({ user, pass }));
  router.use(express.json({ limit: "30mb" }));

  router.post("/", async (req, res) => {
    const parsed = parseInbound(req.body, domain);
    if (!parsed.ok) {
      logger.warn({ reason: parsed.reason }, "inbound webhook rejected");
      res.status(400).json({ error: "Invalid payload" });
      return;
    }
    // Throws on transient failures; Express turns that into a 500 and Postmark retries.
    const result = await processInbound({ store }, parsed.mail);
    res.status(200).json(result);
  });

  return router;
}
