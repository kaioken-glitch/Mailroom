import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Building2, Settings } from "lucide-react";
import { UserMenu } from "@/components/arc/user-menu/user-menu";
import { useAuth } from "../../hooks/useAuth";
import { SETTINGS_EVENT, loadSettings, schemeOf, setScheme, type Scheme } from "../../lib/settings";
import { supabase } from "../../lib/supabase";
import { displayName } from "../../lib/user";

/** Account menu: a bottom sheet on phones, a popover on desktop. Sign out lives here, one step from anywhere. */
export default function AccountMenu({ showName = false }: { showName?: boolean }) {
  const { user } = useAuth();
  const nav = useNavigate();
  const [scheme, setLocal] = useState<Scheme>(() => schemeOf(loadSettings().theme));
  // Stays in step when the theme is changed from the Settings page.
  useEffect(() => {
    const sync = () => setLocal(schemeOf(loadSettings().theme));
    window.addEventListener(SETTINGS_EVENT, sync);
    return () => window.removeEventListener(SETTINGS_EVENT, sync);
  }, []);
  if (!user) return null;
  return (
    <UserMenu
      user={{ name: displayName(user), email: user.email ?? "" }}
      theme={scheme}
      onThemeChange={(next) => { setLocal(next); setScheme(next); }}
      showName={showName}
      align={showName ? "start" : "end"}
      items={[
        { label: "Settings", icon: <Settings size={16} strokeWidth={1.75} />, onSelect: () => nav("/settings") },
        { label: "Companies", icon: <Building2 size={16} strokeWidth={1.75} />, onSelect: () => nav("/companies") },
      ]}
      onSignOut={() => supabase.auth.signOut()}
    />
  );
}
