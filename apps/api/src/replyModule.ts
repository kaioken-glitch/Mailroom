import { Router } from "express";
import { env } from "./config/env";
import { createLogMailer, createPostmarkMailer } from "./modules/outbound/sendReply";
import { getSupabase, supabaseConfigured } from "./lib/supabase";
import { createReplyQueue } from "./modules/outbound/replyQueue";
import { createSupabaseReplyStore } from "./modules/outbound/replyStore";
import { createComposeRouter } from "./routes/emails.compose";
import { createReplyRouter } from "./routes/emails.reply";

export interface ReplyModule {
  router: Router;
  /** POST /api/emails/compose: starts a new conversation. */
  composeRouter: Router;
  /** Sends everything still inside its undo window. Call on shutdown. */
  drain: () => Promise<void>;
}

export function unconfiguredRouter(message: string): Router {
  const router = Router();
  router.use((_req, res) => {
    res.status(503).json({ error: message });
  });
  return router;
}

export function buildReplyModule(): ReplyModule {
  const mailer = env.MAIL_DRY_RUN
    ? createLogMailer()
    : env.POSTMARK_SERVER_TOKEN
      ? createPostmarkMailer(env.POSTMARK_SERVER_TOKEN, env.POSTMARK_MESSAGE_STREAM)
      : undefined;

  if (!supabaseConfigured() || !mailer) {
    return {
      router: unconfiguredRouter("Replies are not configured on this server"),
      composeRouter: unconfiguredRouter("Sending is not configured on this server"),
      drain: () => Promise.resolve(),
    };
  }
  const store = createSupabaseReplyStore(getSupabase());
  const queue = createReplyQueue({ store, mailer });
  return {
    router: createReplyRouter({ store, queue, domain: env.APP_EMAIL_DOMAIN }),
    composeRouter: createComposeRouter({ store, queue, domain: env.APP_EMAIL_DOMAIN }),
    drain: () => queue.drain(),
  };
}