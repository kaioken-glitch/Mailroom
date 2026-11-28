import type { SupabaseClient } from "@supabase/supabase-js";
import type { StatusStore } from "./types";

export function createSupabaseStatusStore(sb: SupabaseClient): StatusStore {
  return {
    async record(kind, instance) {
      const { error } = await sb.from("status_events").insert({ kind, instance });
      if (error) throw new Error(error.message);
    },
    async prune(keepDays) {
      const cutoff = new Date(Date.now() - keepDays * 86_400_000).toISOString();
      const { data, error } = await sb.from("status_events").delete().lt("at", cutoff).select("id");
      if (error) throw new Error(error.message);
      return data?.length ?? 0;
    },
  };
}
