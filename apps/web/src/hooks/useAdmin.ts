import { useEffect, useState } from "react";
import { apiFetch } from "../lib/api";
import { useAuth } from "./useAuth";

// One lookup per signed-in user, shared by the nav, settings and the route guard.
const lookups = new Map<string, Promise<boolean>>();

function lookup(userId: string): Promise<boolean> {
  let found = lookups.get(userId);
  if (!found) {
    found = apiFetch<{ isAdmin: boolean }>("/api/admin/me").then(
      (r) => r.isAdmin,
      () => {
        lookups.delete(userId); // API unreachable: try again next time instead of caching "no"
        return false;
      },
    );
    lookups.set(userId, found);
  }
  return found;
}

/** Whether the signed-in user is an admin. The API decides; this is only for showing links. */
export function useAdmin() {
  const { user, loading: authLoading } = useAuth();
  const id = user?.id;
  const [row, setRow] = useState<{ id: string; isAdmin: boolean } | null>(null);

  useEffect(() => {
    if (!id) return;
    let live = true;
    void lookup(id).then((isAdmin) => {
      if (live) setRow({ id, isAdmin });
    });
    return () => {
      live = false;
    };
  }, [id]);

  const current = row !== null && row.id === id ? row : null;
  return { isAdmin: current?.isAdmin ?? false, loading: authLoading || (!!id && current === null) };
}
