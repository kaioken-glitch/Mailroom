import { useQuery } from "@tanstack/react-query";
import { keys } from "../lib/queryClient";
import { supabase } from "../lib/supabase";
import { useAuth } from "./useAuth";

export function useProfile() {
  const { user } = useAuth();
  const id = user?.id;
  const { data, isPending } = useQuery({
    queryKey: keys.profile(id ?? ""),
    enabled: !!id,
    staleTime: 5 * 60_000, // the username doesn't change while you browse
    queryFn: async () => {
      const { data: row, error } = await supabase.from("profiles").select("username").eq("id", id!).maybeSingle();
      if (error) throw error;
      return { username: row?.username ?? null };
    },
  });

  return { username: data?.username ?? null, loading: !!id && isPending };
}
