import type { NotifyMode, Retention, Uses } from "../mocks/data";

export const usesOptions: { value: Uses; label: string }[] = [
  { value: "support-updates", label: "Support and updates" },
  { value: "support", label: "Support only" },
  { value: "newsletters", label: "Newsletters only" },
];

export const notifyOptions: { value: NotifyMode; label: string }[] = [
  { value: "default", label: "Follow my settings" },
  { value: "on", label: "Always notify" },
  { value: "muted", label: "Muted" },
];

export const retentionOptions: { value: Retention; label: string }[] = [
  { value: "default", label: "Follow my settings" },
  { value: "keep", label: "Keep them" },
  { value: "delete7", label: "Delete after 7 days" },
  { value: "delete30", label: "Delete after 30 days" },
];