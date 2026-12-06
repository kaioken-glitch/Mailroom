import { Bell, Building2, Inbox, LayoutGrid, LifeBuoy, Settings } from "lucide-react";

export type CountKey = "needsYou" | "open" | "updates";

export const navItems: {
  to: string; label: string; short: string; icon: typeof Bell; count?: CountKey;
}[] = [
  { to: "/", label: "Home", short: "Home", icon: LayoutGrid, count: "needsYou" },
  { to: "/support", label: "Support & Complaints", short: "Support", icon: LifeBuoy, count: "open" },
  { to: "/updates", label: "Updates & Tracking", short: "Updates", icon: Bell, count: "updates" },
  { to: "/other", label: "Security & Promotions", short: "Other", icon: Inbox },
  { to: "/companies", label: "Companies", short: "Companies", icon: Building2 },
  { to: "/settings", label: "Settings", short: "Settings", icon: Settings },
];
