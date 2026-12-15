import { useNavigate } from "react-router-dom";
import { Building2, Settings } from "lucide-react";
import { UserMenu } from "@/components/arc/user-menu/user-menu";
import { useAuth } from "../../hooks/useAuth";
import { supabase } from "../../lib/supabase";
import { displayName } from "../../lib/user";

/** Account menu: a bottom sheet on phones, a popover on desktop. Sign out lives here, one step from anywhere. */
export default function AccountMenu({ showName = false }: { showName?: boolean }) {
  const { user } = useAuth();
  const nav = useNavigate();
  if (!user) return null;
  return (
    <UserMenu
      user={{ name: displayName(user), email: user.email ?? "" }}
      showTheme={false}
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
