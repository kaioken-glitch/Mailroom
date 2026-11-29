import type { Router } from "express";
import { getSupabase, supabaseConfigured } from "./lib/supabase";
import { createSupabaseAdminStore } from "./modules/admin/adminStore";
import { createSupabaseStatusReader } from "./modules/status/statusReader";
import { createAdminRouter } from "./routes/admin";
import { unconfiguredRouter } from "./replyModule";

export function buildAdminRouter(): Router {
  if (!supabaseConfigured()) return unconfiguredRouter("Admin is not configured on this server");
  return createAdminRouter({
    store: createSupabaseAdminStore(getSupabase()),
    status: createSupabaseStatusReader(getSupabase()),
  });
}
