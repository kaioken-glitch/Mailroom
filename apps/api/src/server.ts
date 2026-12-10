import { createApp } from "./app";
import { env } from "./config/env";
import { logger } from "./lib/logger";
import { buildReplyModule } from "./replyModule";
import { buildAdminRouter } from "./adminModule";
import { buildInboundRouter } from "./inboundModule";
import { buildFeedbackRouter } from "./feedbackModule";
import { buildThreadsRouters } from "./threadsModule";
import { buildEmailPreferencesRouter } from "./emailPreferencesModule";
import { getSupabase, supabaseConfigured } from "./lib/supabase";
import { createHeartbeat } from "./modules/status/heartbeat";
import { createSupabaseStatusStore } from "./modules/status/statusStore";

const reply = buildReplyModule();
const { threadsRouter, companiesRouter } = buildThreadsRouters();

const server = createApp({ replyRouter: reply.router, composeRouter: reply.composeRouter, feedbackRouter: buildFeedbackRouter(), emailPreferencesRouter: buildEmailPreferencesRouter(), adminRouter: buildAdminRouter(), inboundRouter: buildInboundRouter(), threadsRouter, companiesRouter }).listen(env.PORT, "0.0.0.0", () => {
  logger.info(`API listening on port ${env.PORT}`);
});

// Heartbeats let the public status page read downtime out of the gaps.
const heartbeat =
  env.STATUS_HEARTBEAT && supabaseConfigured()
    ? createHeartbeat({
        store: createSupabaseStatusStore(getSupabase()),
        onError: (err, what) => logger.warn({ err }, `status ${what} write failed`),
      })
    : undefined;
heartbeat?.start();

const shutdown = () => {
  // Send replies that are still inside their undo window instead of losing them,
  // and log a clean shutdown so the restart is not mistaken for an outage.
  void Promise.all([reply.drain(), heartbeat?.stop()]).finally(() => {
    server.close(() => process.exit(0));
  });
};
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);