/** Who a reply should go to, and whether anyone can answer there at all. */

export type ReplyBlockReason = "no_reply" | "own_domain" | "invalid";

const EMAIL = /^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]+$/;
const ANGLE = /<([^<>]+)>/;

/** "Jumia Support <help@jumia.co.ke>" -> "help@jumia.co.ke". null when there is no usable address. */
export function extractEmail(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  const inner = (ANGLE.exec(trimmed)?.[1] ?? trimmed).trim().toLowerCase();
  return inner.length <= 254 && EMAIL.test(inner) ? inner : null;
}

// Local parts that are never read by a person: noreply, do-not-reply, bounce handlers.
// "notifications@" is deliberately not here: GitHub, Linear and others do accept replies there.
const NO_REPLY = /^(no[-_.]?reply|do[-_.]?not[-_.]?reply|dont[-_.]?reply|mailer-daemon|postmaster|bounces?)([-_.+0-9]|$)/;

export function isNoReplyAddress(email: string): boolean {
  const local = email.split("@")[0] ?? "";
  return NO_REPLY.test(local.toLowerCase());
}

/**
 * The address a reply to this mail should go to: its Reply-To when that is a real mailbox, otherwise
 * the From address. A no-reply Reply-To is ignored, so a real From address is still reachable.
 */
export function chooseReplyAddress(replyTo: string | null | undefined, from: string | null | undefined): string | null {
  const r = extractEmail(replyTo);
  if (r && !isNoReplyAddress(r)) return r;
  return extractEmail(from) ?? r;
}

export type RecipientCheck = { ok: true; email: string } | { ok: false; reason: ReplyBlockReason };

export function checkRecipient(address: string | null | undefined, appDomain: string): RecipientCheck {
  const email = extractEmail(address);
  if (!email) return { ok: false, reason: "invalid" };
  // Writing to our own domain would loop the mail straight back into Mailroom.
  if (email.slice(email.lastIndexOf("@") + 1) === appDomain.toLowerCase()) return { ok: false, reason: "own_domain" };
  if (isNoReplyAddress(email)) return { ok: false, reason: "no_reply" };
  return { ok: true, email };
}

export const BLOCK_MESSAGES: Record<ReplyBlockReason, string> = {
  no_reply: "This sender doesn't accept replies",
  own_domain: "That address belongs to Mailroom, so it can't be written to",
  invalid: "There is no valid address to reply to",
};

/** A display name for the From line, safe to put between quotes. Empty when nothing usable is left. */
export function cleanDisplayName(name: string | undefined): string {
  return (name ?? "").replace(/[\r\n"<>\\@,;]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
}

export function formatFrom(address: string, name: string | undefined): string {
  const display = cleanDisplayName(name);
  return display ? `"${display}" <${address}>` : address;
}

/**
 * Cc/Bcc lists: valid addresses only, no repeats, nothing already in "to", nothing on our own domain.
 * Returns the cleaned lists, or the first bad entry.
 */
export function cleanCopies(
  lists: { cc?: string[]; bcc?: string[] },
  to: string,
  appDomain: string,
): { ok: true; cc: string[]; bcc: string[] } | { ok: false; bad: string } {
  const seen = new Set([to.toLowerCase()]);
  const out: Record<"cc" | "bcc", string[]> = { cc: [], bcc: [] };
  for (const key of ["cc", "bcc"] as const) {
    for (const raw of lists[key] ?? []) {
      const c = checkRecipient(raw, appDomain);
      // A no-reply Cc is harmless to send but pointless, so only invalid and own-domain entries are refused.
      if (!c.ok && c.reason !== "no_reply") return { ok: false, bad: raw };
      const email = extractEmail(raw);
      if (!email || seen.has(email)) continue;
      seen.add(email);
      out[key].push(email);
    }
  }
  return { ok: true, ...out };
}
