import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const key =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY;
if (!url || !key) {
  throw new Error(
    "Missing VITE_SUPABASE_URL or a Supabase publishable key",
  );
}

export const supabase = createClient(url, key);