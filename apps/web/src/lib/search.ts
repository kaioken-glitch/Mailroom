import type { Ticket } from "../mocks/data";

/** Case-insensitive match on sender, subject and preview. An empty query matches everything. */
export function matchesQuery(t: Ticket, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return [t.company, t.subject, t.preview].some((s) => s.toLowerCase().includes(q));
}
