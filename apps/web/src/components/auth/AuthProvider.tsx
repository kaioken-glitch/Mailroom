import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { AuthContext } from "../../lib/authContext";
import { rememberSession } from "../../lib/accounts";
import { queryClient } from "../../lib/queryClient";
import { supabase } from "../../lib/supabase";

export default function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const lastUserId = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    // Cached tickets belong to one person. If the signed-in user changes (or signs out), wipe the
    // cache so the next person never sees the previous person's conversations.
    const track = (s: Session | null) => {
      const id = s?.user.id ?? null;
      if (lastUserId.current !== undefined && lastUserId.current !== id) queryClient.clear();
      lastUserId.current = id;
      // Keep this account's sign-in saved (and its rotated tokens current) for the account switcher.
      if (s) void rememberSession(s);
    };

    supabase.auth.getSession().then(({ data }) => {
      track(data.session);
      setSession(data.session);
      setLoading(false);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, s) => {
      track(s);
      setSession(s);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  return (
    <AuthContext.Provider value={{ session, user: session?.user ?? null, loading }}>
      {children}
    </AuthContext.Provider>
  );
}
