import type { SupabaseClient } from "@supabase/supabase-js";
import { rowToDb, type LinkCheckDeps } from "./linkChecks";

/**
 * Kept apart from IngestStore on purpose: adding a method there would force every test fake of the
 * store to implement it. Every row carries user_id, because the secret key bypasses RLS.
 */
export function createSupabaseLinkCheckStore(sb: SupabaseClient): LinkCheckDeps {
  return {
    async save(rows) {
      if (rows.length === 0) return;
      const { error } = await sb
        .from("link_checks")
        .upsert(rows.map(rowToDb), { onConflict: "message_id,url" });
      if (error) throw new Error(error.message);
    },
  };
}