import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env } from "../config/env";

let client: SupabaseClient | undefined;

export const supabaseConfigured = () => Boolean(env.SUPABASE_URL && env.SUPABASE_SECRET_KEY);

/** Server-side client using the secret key. It bypasses RLS, so every query must filter by user id. */
export function getSupabase(): SupabaseClient {
  if (!env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY) throw new Error("Supabase is not configured");
  client ??= createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client;
}