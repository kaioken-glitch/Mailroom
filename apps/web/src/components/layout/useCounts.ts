import { tickets } from "../../mocks/data";

/** Small numbers shown next to nav items. Swap for real data when the backend is wired. */
export function useCounts() {
  const needsYou = tickets.filter((t) => t.status === "open" && t.awaiting === "you").length;
  const open = tickets.filter((t) => t.category === "support" && t.status === "open").length;
  const updates = tickets.filter((t) => t.category === "updates").length;
  return { needsYou, open, updates } as const;
}
