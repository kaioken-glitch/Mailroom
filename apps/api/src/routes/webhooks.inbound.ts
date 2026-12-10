import express, { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { logger } from "../lib/logger";
import { verifyWebhook } from "../middleware/verifyWebhook";
import { parseInbound } from "../modules/ingest/parse";
import { processInbound, type ProcessDeps } from "../modules/ingest/processInbound";
import type { ForwardMode, IngestStore, ParsedMail } from "../modules/ingest/types";

export interface InboundRouteDeps {
  store: IngestStore;
  domain: string;
  user: string;
  pass: string;
  onSecurityMail?: (info: { userId: string; mail: ParsedMail; mode: ForwardMode }) => Promise<void>;
  /** Runs the link checks for stored security mail. Was built in inboundModule but never reached processInbound. */
  onLinks?: ProcessDeps["onLinks"];
}

export function createInboundRouter({ store, domain, user, pass, onSecurityMail, onLinks }: InboundRouteDeps): Router {
  const router = Router();

  // Wrong passwords are what an attacker produces, so only failed requests count. A valid
  // Postmark delivery never uses up the allowance, but guessing is cut off after a few tries.
  router.use(
    rateLimit({
      windowMs: 15 * 60_000,
      limit: 20,
      skipSuccessfulRequests: true,
      standardHeaders: "draft-7",
      legacyHeaders: false,
      message: { error: "Too many failed attempts" },
    }),
  );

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
    const result = await processInbound(
      { store, ...(onSecurityMail ? { onSecurityMail } : {}), ...(onLinks ? { onLinks } : {}) },
      parsed.mail,
    );
    res.status(200).json(result);
  });

  return router;
}