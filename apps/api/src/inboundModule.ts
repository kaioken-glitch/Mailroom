import type { Router } from "express";
import { env } from "./config/env";
import { getSupabase, supabaseConfigured } from "./lib/supabase";
import { createSupabaseIngestStore } from "./modules/ingest/ingestStore";
import { unconfiguredRouter } from "./replyModule";
import { createInboundRouter } from "./routes/webhooks.inbound";

/** Fails closed: without Supabase and webhook credentials, the endpoint answers 503. */
export function buildInboundRouter(): Router {
  if (!supabaseConfigured() || !env.INBOUND_WEBHOOK_USER || !env.INBOUND_WEBHOOK_PASS) {
    return unconfiguredRouter("Inbound mail is not configured on this server");
  }
  return createInboundRouter({
    store: createSupabaseIngestStore(getSupabase()),
    domain: env.APP_EMAIL_DOMAIN,
    user: env.INBOUND_WEBHOOK_USER,
    pass: env.INBOUND_WEBHOOK_PASS,
  });
}
