import { createApp } from "./app";
import { env } from "./config/env";
import { logger } from "./lib/logger";
import { buildReplyModule } from "./replyModule";

const reply = buildReplyModule();

const server = createApp({ replyRouter: reply.router }).listen(env.PORT, "0.0.0.0", () => {
  logger.info(`API listening on port ${env.PORT}`);
});

const shutdown = () => {
  // Send replies that are still inside their undo window instead of losing them.
  void reply.drain().finally(() => {
    server.close(() => process.exit(0));
  });
};
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);