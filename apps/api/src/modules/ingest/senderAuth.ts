import type { PostmarkInbound } from "../../lib/postmark";
import { fallbackDomain } from "./matchCompany";

type RawHeaders = PostmarkInbound["Headers"];

const domainOf = (email: string) => email.slice(email.lastIndexOf("@") + 1).trim().toLowerCase();
const sameOrg = (a: string, b: string) => {
  const x = fallbackDomain(`x@${a}`);
  const y = fallbackDomain(`x@${b}`);
  return x.includes(".") && x === y;
};

/**
 * Postmark adds its own Received-SPF header above the original message. A sender can also
 * put a Received-SPF line in their mail, so only a header that comes before the first
 * "Received" hop (the original message's own trail) is trusted.
 */
export function trustedSpfHeader(headers: RawHeaders): string | null {
  for (const h of headers) {
    const name = h.Name.toLowerCase();
    if (name === "received") return null;
    if (name === "received-spf") return h.Value;
  }
  return null;
}

/** True only when SPF explicitly failed or softfailed. A missing or neutral result is not a failure. */
export function spfExplicitlyFailed(spf: string | null): boolean {
  return Boolean(spf && /^\s*(fail|softfail)\b/i.test(spf));
}

/**
 * SPF must pass AND the domain it checked (the envelope sender) must match the From domain,
 * otherwise anyone could pass SPF on their own domain and still write any From line they like.
 * Mail relayed through a bulk sender usually fails the second test and shows as unverified.
 */
export function isSenderVerified(spf: string | null, fromEmail: string): boolean {
  if (!spf || !/^\s*pass\b/i.test(spf)) return false;
  const envelope = /envelope-from=<?([^\s;>]+)/i.exec(spf)?.[1];
  if (!envelope?.includes("@")) return false;
  return sameOrg(domainOf(envelope), domainOf(fromEmail));
}
