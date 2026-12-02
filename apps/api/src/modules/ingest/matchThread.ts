import { referencedIds } from "./parse";
import type { IngestStore, ParsedMail, ThreadRef } from "./types";

const FALLBACK_WINDOW_DAYS = 30;

/** "Re: Fwd: Refund #4821 " -> "refund #4821" */
export function normalizeSubject(subject: string): string {
  let s = subject.trim();
  for (;;) {
    const next = s.replace(/^(re|fwd?|aw|sv)\s*:\s*/i, "");
    if (next === s) break;
    s = next;
  }
  return s.replace(/\s+/g, " ").trim().toLowerCase();
}

/**
 * Finds the thread an inbound mail belongs to, strongest signal first:
 *  1. the reply token in the address the company replied to (set as Reply-To by buildHeaders)
 *  2. In-Reply-To / References pointing at a message we stored
 *  3. same sender domain and same normalized subject in the last 30 days (verified senders only:
 *     the sender domain is just the From line, so an unverified mail must not be able to join a real thread)
 * Returns null when the mail starts a new conversation.
 */
export async function matchThread(
  store: Pick<IngestStore, "findThreadByToken" | "findThreadByMessageIds" | "findRecentThread">,
  input: { userId: string; mail: ParsedMail; senderDomain: string; now?: Date },
): Promise<ThreadRef | null> {
  const { userId, mail, senderDomain } = input;

  if (mail.recipient?.token) {
    const byToken = await store.findThreadByToken(userId, mail.recipient.token);
    if (byToken) return byToken;
  }

  const ids = referencedIds(mail);
  if (ids.length) {
    const byId = await store.findThreadByMessageIds(userId, ids);
    if (byId) return byId;
  }

  if (!mail.senderVerified) return null;

  const normalizedSubject = normalizeSubject(mail.subject);
  if (!normalizedSubject || normalizedSubject === "(no subject)") return null;
  const since = new Date((input.now ?? new Date()).getTime() - FALLBACK_WINDOW_DAYS * 86_400_000).toISOString();
  return store.findRecentThread({ userId, senderDomain, normalizedSubject, since });
}
