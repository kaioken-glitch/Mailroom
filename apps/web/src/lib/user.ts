import type { User } from "@supabase/supabase-js";

export function displayName(user: User | null): string {
  const meta = user?.user_metadata ?? {};
  const full = (meta.full_name ?? meta.name) as string | undefined;
  if (full?.trim()) return full.trim().split(" ")[0];

  const local = user?.email?.split("@")[0] ?? "";
  const first = local.split(/[._-]/)[0].replace(/\d+/g, "");
  return first ? first[0].toUpperCase() + first.slice(1) : "there";
}

export function greeting(date = new Date()): string {
  const h = date.getHours();
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

export const APP_DOMAIN = import.meta.env.VITE_APP_EMAIL_DOMAIN ?? "in.mailroom.com.de";

export const appAddress = (username: string | null | undefined) =>
  username ? `${username}@${APP_DOMAIN}` : null;