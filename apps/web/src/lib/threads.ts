import type { Status, Ticket } from "../mocks/data";
import { rememberDomain } from "./logo";
import { dayLabel, timeAgo } from "./statusFormat";

/** One item of GET /api/threads -> { threads: ApiThread[], nextBefore }. */
export interface ApiThread {
  id: string;
  subject: string;
  category: "support" | "update" | "promo" | "security";
  status: Status;
  awaiting: "you" | "company" | null;
  senderName: string | null;
  senderEmail: string;
  senderDomain: string;
  companyId: string | null;
  lastMessageAt: string;
  preview: string;
  unreadCount: number;
}

/** GET /api/threads/counts */
export interface ApiCounts {
  support: { open: number; awaitingYou: number };
  update: number;
  promo: number;
  security: number;
  unreadMessages: number;
}

function when(iso: string): string {
  const age = Date.now() - new Date(iso).getTime();
  return age < 86_400_000 * 2 ? timeAgo(iso) : dayLabel(iso);
}

/** Support and update threads become the UI's Ticket. Promo and security get their own lanes later. */
export function toTicket(t: ApiThread): Ticket | null {
  if (t.category !== "support" && t.category !== "update") return null;
  const company = t.senderName?.trim() || t.senderDomain;
  rememberDomain(company, t.senderDomain);
  return {
    id: t.id,
    company,
    subject: t.subject.trim() || "(no subject)",
    category: t.category === "support" ? "support" : "updates",
    status: t.status,
    awaiting: t.awaiting,
    preview: t.preview,
    at: when(t.lastMessageAt),
  };
}