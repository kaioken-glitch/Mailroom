import { createApp } from "./app";
import { env } from "./config/env";
import { logger } from "./lib/logger";

const server = createApp().listen(env.PORT, "0.0.0.0", () => {
  logger.info(`API listening on port ${env.PORT}`);
});

const shutdown = () => {
  server.close(() => process.exit(0));
};
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);