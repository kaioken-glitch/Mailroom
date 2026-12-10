import type { Router } from "express";
import { env } from "./config/env";
import { createInboundHtmlLookup } from "./lib/postmarkMessages";
import { getSupabase, supabaseConfigured } from "./lib/supabase";
import { createSupabaseThreadStore } from "./modules/threads/threadStore";
import { unconfiguredRouter } from "./replyModule";
import { createCompaniesRouter } from "./routes/companies";
import { createThreadsRouter } from "./routes/threads";

/** Fails closed: without Supabase credentials these endpoints answer 503. */
export function buildThreadsRouters(): { threadsRouter: Router; companiesRouter: Router } {
  if (!supabaseConfigured()) {
    return {
      threadsRouter: unconfiguredRouter("Threads are not configured on this server"),
      companiesRouter: unconfiguredRouter("Companies are not configured on this server"),
    };
  }
  const store = createSupabaseThreadStore(getSupabase(), {
    appDomain: env.APP_EMAIL_DOMAIN,
    ...(env.POSTMARK_SERVER_TOKEN ? { lookupInboundHtml: createInboundHtmlLookup(env.POSTMARK_SERVER_TOKEN) } : {}),
  });
  return {
    threadsRouter: createThreadsRouter({ store }),
    companiesRouter: createCompaniesRouter({ store }),
  };
}