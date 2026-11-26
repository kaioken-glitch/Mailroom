import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { useAuth } from "./useAuth";

export function useProfile() {
  const { user } = useAuth();
  const id = user?.id;
  const [row, setRow] = useState<{ id: string; username: string | null } | null>(null);

  useEffect(() => {
    if (!id) return;
    let live = true;
    supabase
      .from("profiles")
      .select("username")
      .eq("id", id)
      .maybeSingle()
      .then(({ data }) => {
        if (live) setRow({ id, username: data?.username ?? null });
      });
    return () => {
      live = false;
    };
  }, [id]);

  return { username: row?.username ?? null, loading: !!id && row?.id !== id };
}