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
  composeRouter?: Router;
  feedbackRouter?: Router;
  emailPreferencesRouter?: Router;
  adminRouter?: Router;
  inboundRouter?: Router;
  threadsRouter?: Router;
  companiesRouter?: Router;
}

// The desktop app loads from file://, so its requests send "Origin: null".
// Auth is a bearer token (no cookies), so allowing it doesn't expose a session.
const allowedOrigins = [env.WEB_ORIGIN, "app://mailroom"];

export function createApp(deps: AppDeps = {}) {
  const app = express();
  app.set("trust proxy", 1);

  app.use(pinoHttp({ logger }));
  app.use(requestFeed);
  app.use(helmet());
  app.use(
    cors({
      origin: (origin, cb) => cb(null, !origin || allowedOrigins.includes(origin)),
    }),
  );

  // The inbound webhook sits above the global parser: it authenticates first and has its own
  // larger JSON limit, because emails can carry attachments.
  app.use("/webhooks/postmark/inbound", deps.inboundRouter ?? unconfiguredRouter("Inbound mail is not configured on this server"));

  app.use(express.json({ limit: "1mb" }));

  app.use("/", status);
  app.use("/health", health);
  app.use("/api", apiLimiter);
  app.use("/api/emails/reply", deps.replyRouter ?? unconfiguredRouter("Replies are not configured on this server"));
  app.use("/api/feedback", deps.feedbackRouter ?? unconfiguredRouter("Feedback is not configured on this server"));
  app.use("/api/email-preferences", deps.emailPreferencesRouter ?? unconfiguredRouter("Email settings are not configured on this server"));
  app.use("/api/emails/compose", deps.composeRouter ?? unconfiguredRouter("Sending is not configured on this server"));

  app.use("/api/threads", deps.threadsRouter ?? unconfiguredRouter("Threads are not configured on this server"));
  app.use("/api/companies", deps.companiesRouter ?? unconfiguredRouter("Companies are not configured on this server"));

  app.use("/api/admin", deps.adminRouter ?? unconfiguredRouter("Admin is not configured on this server"));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}