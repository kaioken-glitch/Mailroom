import type { Router } from "express";
import { env } from "./config/env";
import { getSupabase, supabaseConfigured } from "./lib/supabase";
import { createSupabaseIngestStore } from "./modules/ingest/ingestStore";
import { createSecurityForwarder } from "./modules/notify";
import { createLogMailer, createPostmarkMailer } from "./modules/outbound/sendReply";
import { unconfiguredRouter } from "./replyModule";
import { createInboundRouter } from "./routes/webhooks.inbound";

/** Fails closed: without Supabase and webhook credentials, the endpoint answers 503. */
export function buildInboundRouter(): Router {
  if (!supabaseConfigured() || !env.INBOUND_WEBHOOK_USER || !env.INBOUND_WEBHOOK_PASS) {
    return unconfiguredRouter("Inbound mail is not configured on this server");
  }
  const sb = getSupabase();
  const mailer = env.MAIL_DRY_RUN
    ? createLogMailer()
    : env.POSTMARK_SERVER_TOKEN
      ? createPostmarkMailer(env.POSTMARK_SERVER_TOKEN, env.POSTMARK_MESSAGE_STREAM)
      : undefined;
  // Without a mailer the mail is still stored; it just can't be copied to the personal inbox.
  const onSecurityMail = mailer
    ? createSecurityForwarder({
        mailer,
        from: `security@${env.APP_EMAIL_DOMAIN}`,
        resolveEmail: async (userId) => (await sb.auth.admin.getUserById(userId)).data.user?.email ?? null,
      })
    : undefined;
  return createInboundRouter({
    ...(onSecurityMail ? { onSecurityMail } : {}),
    store: createSupabaseIngestStore(sb),
    domain: env.APP_EMAIL_DOMAIN,
    user: env.INBOUND_WEBHOOK_USER,
    pass: env.INBOUND_WEBHOOK_PASS,
  });
}
