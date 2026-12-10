import type { Router } from "express";
import { env } from "./config/env";
import { logger } from "./lib/logger";
import { getSupabase, supabaseConfigured } from "./lib/supabase";
import { createSupabaseFeedbackStore } from "./modules/feedback/feedbackStore";
import { createGitHubIssueClient, type IssueClient } from "./modules/feedback/github";
import { createFeedbackService } from "./modules/feedback/service";
import { createLogMailer, createPostmarkMailer } from "./modules/outbound/sendReply";
import { createFeedbackRouter } from "./routes/feedback";
import { unconfiguredRouter } from "./replyModule";

// These are read here, straight from process.env, so this file works with the existing config/env.ts.
// ("./config/env" has already loaded .env by the time this runs.)
const optional = (name: string): string | undefined => process.env[name]?.trim() || undefined;

export function buildFeedbackRouter(): Router {
  const mailer = env.MAIL_DRY_RUN
    ? createLogMailer()
    : env.POSTMARK_SERVER_TOKEN
      ? createPostmarkMailer(env.POSTMARK_SERVER_TOKEN, env.POSTMARK_MESSAGE_STREAM)
      : undefined;
  if (!supabaseConfigured() || !mailer) return unconfiguredRouter("Feedback is not configured on this server");

  // Reports go to the support account's Mailroom address (so the team reads and answers them in
  // Mailroom), unless SUPPORT_EMAIL points at a different inbox.
  const supportTo = optional("SUPPORT_EMAIL") ?? `${optional("SUPPORT_USERNAME") ?? "support"}@${env.APP_EMAIL_DOMAIN}`;

  const token = optional("GITHUB_TOKEN");
  const repo = optional("GITHUB_REPO");
  let issues: IssueClient | undefined;
  if (token && repo) {
    try {
      issues = createGitHubIssueClient({ token, repo });
    } catch (err) {
      // A malformed GITHUB_REPO should not stop the API: reports still reach the support inbox.
      logger.warn({ err }, "GitHub issues are disabled: GITHUB_REPO must look like owner/name");
    }
  }
  if (!issues) logger.info("GitHub issues are off (GITHUB_TOKEN and GITHUB_REPO not both set): feedback goes to the support inbox only");

  const service = createFeedbackService({
    store: createSupabaseFeedbackStore(getSupabase()),
    mailer,
    ...(issues ? { issues } : {}),
    supportTo,
    supportFrom: `noreply@${env.APP_EMAIL_DOMAIN}`,
  });
  return createFeedbackRouter({ service });
}