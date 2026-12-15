import { Bell, Building2, LayoutGrid, LifeBuoy, Settings, ShieldCheck } from "lucide-react";

export type CountKey = "needsYou" | "open" | "updates";

export interface NavItem {
  to: string;
  label: string;
  short: string;
  icon: typeof Bell;
  count?: CountKey;
  /** Shown in the phone tab bar. Five at most (Hick's law); the rest live on Home and in Settings. */
  tab: boolean;
  group: "mail" | "manage";
}

export const navItems: NavItem[] = [
  { to: "/", label: "Home", short: "Home", icon: LayoutGrid, count: "needsYou", tab: true, group: "mail" },
  { to: "/support", label: "Support and complaints", short: "Support", icon: LifeBuoy, count: "open", tab: true, group: "mail" },
  { to: "/updates", label: "Updates and tracking", short: "Updates", icon: Bell, count: "updates", tab: true, group: "mail" },
  { to: "/other", label: "Security and promotions", short: "Filtered", icon: ShieldCheck, tab: false, group: "mail" },
  { to: "/companies", label: "Companies", short: "Companies", icon: Building2, tab: true, group: "manage" },
  { to: "/settings", label: "Settings", short: "Settings", icon: Settings, tab: true, group: "manage" },
];


