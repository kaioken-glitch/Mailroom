import type { Msg, Status, Ticket } from "../mocks/data";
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
  senderVerified?: boolean | null;
  canReply?: boolean;
  replyBlockedReason?: "no_reply" | "own_domain" | "invalid";
}

/** GET /api/threads/counts */
export interface ApiCounts {
  support: { open: number; awaitingYou: number };
  update: number;
  promo: number;
  security: number;
  unreadMessages: number;
}

export function when(iso: string): string {
  const age = Date.now() - new Date(iso).getTime();
  return age < 86_400_000 * 2 ? timeAgo(iso) : dayLabel(iso);
}

/** Every thread becomes a Ticket. Security and promo mail is listed on the "Other" page, not on Home. */
export function toTicket(t: ApiThread): Ticket | null {
  const unverified = t.senderVerified === false;
  // A display name is free text anyone can set, so an unverified sender is shown by its domain.
  const company = unverified ? t.senderDomain : t.senderName?.trim() || t.senderDomain;
  rememberDomain(company, t.senderDomain);
  return {
    id: t.id,
    company,
    subject: t.subject.trim() || "(no subject)",
    category: t.category === "support" ? "support" : t.category === "update" ? "updates" : t.category,
    status: t.status,
    awaiting: t.awaiting,
    preview: t.preview,
    at: when(t.lastMessageAt),
    ...(unverified ? { unverified } : {}),
    ...(t.canReply === false ? { canReply: false, replyBlockedReason: t.replyBlockedReason ?? "no_reply" } : {}),
  };
}

/** One item of GET /api/threads/:id -> { thread, messages: ApiMessage[] }. */
export interface ApiMessage {
  id: string;
  direction: "inbound" | "outbound";
  bodyText: string;
  createdAt: string;
  senderVerified?: boolean | null;
  bodyHtml?: string | null;
}

export const toMsg = (m: ApiMessage): Msg => ({
  id: m.id,
  from: m.direction === "outbound" ? "you" : "company",
  text: m.bodyText,
  ...(m.bodyHtml ? { html: m.bodyHtml } : {}),
  at: when(m.createdAt),
  ...(m.senderVerified === false ? { unverified: true } : {}),
});

export const daysSince = (iso: string) => Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000));
