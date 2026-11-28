import cors from "cors";
import helmet from "helmet";
import { pinoHttp } from "pino-http";
import { env } from "./config/env";
import { logger } from "./lib/logger";
import { requestFeed } from "./lib/requestFeed";
import { errorHandler, notFound } from "./middleware/errorHandler";
import { apiLimiter } from "./middleware/rateLimit";
import health from "./routes/health";
import status from "./routes/status";
import express, { type Router } from "express";          // add `type Router`
import { unconfiguredRouter } from "./replyModule"; 

export interface AppDeps {                                 // new, above createApp
  replyRouter?: Router;
  adminRouter?: Router;
}

export function createApp(deps: AppDeps = {}) {
  const app = express();
  app.set("trust proxy", 1);

  app.use(pinoHttp({ logger }));
  app.use(requestFeed);
  app.use(helmet());
  app.use(cors({ origin: env.WEB_ORIGIN }));

  // The inbound email webhook will be mounted above this line later,
  // with its own larger JSON limit, because emails can carry attachments.
  app.use(express.json({ limit: "1mb" }));

  app.use("/", status);
  app.use("/health", health);
  app.use("/api", apiLimiter);
  app.use("/api/emails/reply", deps.replyRouter ?? unconfiguredRouter("Replies are not configured on this server"));

  app.use("/api/admin", deps.adminRouter ?? unconfiguredRouter("Admin is not configured on this server"));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}