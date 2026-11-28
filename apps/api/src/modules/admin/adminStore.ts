import type { SupabaseClient } from "@supabase/supabase-js";

export interface AdminStore {
  isAdmin(userId: string): Promise<boolean>;
}

export function createSupabaseAdminStore(sb: SupabaseClient): AdminStore {
  return {
    async isAdmin(userId) {
      const { data, error } = await sb.from("admins").select("user_id").eq("user_id", userId).maybeSingle();
      if (error) throw new Error(error.message);
      return data !== null;
    },
  };
}
