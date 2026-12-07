import type { PostmarkInbound } from "../../lib/postmark";
import { fallbackDomain } from "./matchCompany";

type RawHeaders = PostmarkInbound["Headers"];

const domainOf = (email: string) => email.slice(email.lastIndexOf("@") + 1).trim().toLowerCase();
const sameOrg = (a: string, b: string) => {
  const x = fallbackDomain(`x@${a}`);
  const y = fallbackDomain(`x@${b}`);
  return x.includes(".") && x === y;
};

/** Postmark's own spam-check hop ("by p-pm-inbound....postmarkapp.com (Postfix, from userid 996)"). It is not part of the sender's trail. */
const isPostmarkOwnHop = (value: string) => /^\s*by\s+\S+\.postmarkapp\.com\b/i.test(value);

/**
 * Postmark adds its own headers (Received-SPF, X-Spam-Tests) above the original message. A sender can
 * also put such lines in their mail, so only a header that comes before the first "Received" hop of the
 * original message's own trail is trusted. Postmark's own leading hop is skipped, not treated as that trail.
 */
function trustedHeader(headers: RawHeaders, wanted: string): string | null {
  for (const h of headers) {
    const name = h.Name.toLowerCase();
    if (name === "received" && !isPostmarkOwnHop(h.Value)) return null;
    if (name === wanted) return h.Value;
  }
  return null;
}

export const trustedSpfHeader = (headers: RawHeaders): string | null => trustedHeader(headers, "received-spf");

/** True only when SPF explicitly failed or softfailed. A missing or neutral result is not a failure. */
export function spfExplicitlyFailed(spf: string | null): boolean {
  return Boolean(spf && /^\s*(fail|softfail)\b/i.test(spf));
}

/**
 * SPF must pass AND the domain it checked (the envelope sender) must match the From domain,
 * otherwise anyone could pass SPF on their own domain and still write any From line they like.
 * Mail relayed through a bulk sender usually fails the second test; dkimAuthorValid covers that case.
 */
export function isSenderVerified(spf: string | null, fromEmail: string): boolean {
  if (!spf || !/^\s*pass\b/i.test(spf)) return false;
  // Postmark writes the address in quotes: envelope-from="a@b.com"
  const envelope = /envelope-from="?<?([^\s;>"]+)/i.exec(spf)?.[1];
  if (!envelope?.includes("@")) return false;
  return sameOrg(domainOf(envelope), domainOf(fromEmail));
}

/**
 * True when Postmark's spam check found a valid DKIM signature from the author's own domain
 * (SpamAssassin's DKIM_VALID_AU). A forger cannot produce that for a domain they do not control,
 * and relayed mail (SendGrid, Zendesk...) signed with the brand's domain passes here even though SPF belongs to the relay.
 */
export function dkimAuthorValid(headers: RawHeaders): boolean {
  const tests = trustedHeader(headers, "x-spam-tests");
  return Boolean(tests && tests.split(/[\s,]+/).includes("DKIM_VALID_AU"));
}