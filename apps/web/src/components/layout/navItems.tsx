import { Bell, Building2, LayoutGrid, LifeBuoy, Settings } from "lucide-react";

export const navItems = [
  { to: "/", label: "All", short: "All", icon: LayoutGrid },
  { to: "/support", label: "Support & Complaints", short: "Support", icon: LifeBuoy },
  { to: "/updates", label: "Updates & Tracking", short: "Updates", icon: Bell },
  { to: "/companies", label: "Companies", short: "Companies", icon: Building2 },
  { to: "/settings", label: "Settings", short: "Settings", icon: Settings },
];