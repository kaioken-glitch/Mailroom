import type { Kind, Status, Ticket } from "../mocks/data";
import { rememberDomain } from "./logo";
import { dayLabel, timeAgo } from "./statusFormat";

/**
 * ASSUMED shape of one item from GET /api/threads.
 * Every field name below is a guess: paste a real response and adjust THIS file only.
 */
export interface ApiThread {
  id: string;
  subject: string | null;
  category: "support" | "update" | "promo" | "security";
  status?: string | null; // "open" | "resolved" ...
  kind?: string | null; // orders | billing | account
  company?: { name: string; domain?: string | null } | string | null;
  company_name?: string | null;
  company_domain?: string | null;
  last_message_at?: string | null;
  last_message_direction?: "inbound" | "outbound" | null;
  preview?: string | null;
  snippet?: string | null;
}

/** ASSUMED shape of GET /api/threads/counts. */
export interface ApiCounts {
  support?: number;
  update?: number;
  promo?: number;
  security?: number;
  needs_you?: number;
}

const KINDS: Kind[] = ["orders", "billing", "account"];

function companyOf(t: ApiThread): { name: string; domain: string | null } {
  if (typeof t.company === "string") return { name: t.company, domain: t.company_domain ?? null };
  return {
    name: t.company?.name ?? t.company_name ?? "Unknown sender",
    domain: t.company?.domain ?? t.company_domain ?? null,
  };
}

function when(iso: string | null | undefined): string {
  if (!iso) return "";
  const age = Date.now() - new Date(iso).getTime();
  return age < 86_400_000 * 2 ? timeAgo(iso) : dayLabel(iso);
}

/** Support/update threads become the UI's Ticket. Promo and security return null: they get their own lanes. */
export function toTicket(t: ApiThread): Ticket | null {
  if (t.category !== "support" && t.category !== "update") return null;
  const { name, domain } = companyOf(t);
  if (domain) rememberDomain(name, domain);

  const isSupport = t.category === "support";
  const status: Status = !isSupport ? "update" : t.status === "resolved" ? "resolved" : "open";
  const awaiting: Ticket["awaiting"] =
    !isSupport || status === "resolved" ? null : t.last_message_direction === "inbound" ? "you" : "company";

  return {
    id: t.id,
    company: name,
    subject: t.subject?.trim() || "(no subject)",
    category: isSupport ? "support" : "updates",
    kind: KINDS.find((k) => k === t.kind),
    status,
    awaiting,
    preview: t.preview ?? t.snippet ?? "",
    at: when(t.last_message_at),
  };
}