import type { Router } from "express";
import { env } from "./config/env";
import { supabaseConfigured } from "./lib/supabase";
import { createPostmarkPreferences, createPreferencesClient } from "./modules/preferences/emailPreferences";
import { unconfiguredRouter } from "./replyModule";
import { createEmailPreferencesRouter } from "./routes/emailPreferences";

export function buildEmailPreferencesRouter(): Router {
  if (!supabaseConfigured() || env.MAIL_DRY_RUN || !env.POSTMARK_SERVER_TOKEN) {
    return unconfiguredRouter("Email settings are not configured on this server");
  }
  const stream = process.env.FEEDBACK_STREAM?.trim() || "broadcast";
  return createEmailPreferencesRouter({
    preferences: createPostmarkPreferences(createPreferencesClient(env.POSTMARK_SERVER_TOKEN), stream),
  });
}
