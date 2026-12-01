import type { Category, ParsedMail } from "./types";

/**
 * Classifier. Named "safety net" because the security rules run first and win:
 * a password reset or login code must never end up in the promotions strip or be
 * auto-cleaned, so this errs toward calling mail "security".
 */

const SECURITY: RegExp[] = [
  /\b(password|passcode)\b.{0,40}\breset\b|\breset\b.{0,40}\b(password|passcode)\b/i,
  /\b(verification|security|confirmation|login|log[- ]?in|sign[- ]?in|one[- ]time|authentication)\s+(code|pin)\b/i,
  /\b(otp|2fa|two[- ]factor|2[- ]step|multi[- ]factor)\b/i,
  /\b(new|unusual|suspicious|unrecognized)\s+(sign[- ]?in|log[- ]?in|device|activity|location)\b/i,
  /\bsecurity alert\b/i,
  /\b(verify|confirm)\s+(your\s+)?(e-?mail|account|identity)\b/i,
  /\byour (code|pin) is\b/i,
];
const PROMO_SUBJECT =
  /\b\d{1,3}\s?% off\b|\b(sale|deals?|offers?|discounts?|coupon|promo(tion)?|newsletter|flash|black friday|limited time)\b/i;
const TRANSACTIONAL =
  /\b(order|receipt|invoice|payment|paid|shipped|delivered|delivery|refund|confirm(ed|ation)?|statement|token|renew(ed|al)?|ticket|case)\b/i;
const SUPPORT_SENDER = /^(support|help|care|customer(care|service)|service|helpdesk|assist)/i;
const SUPPORT_SUBJECT = /\b(ticket|case)\s*#?\s*\w*\d|\[#?\d+\]/i;

export interface Classification {
  category: Category;
  reason: string;
}

export function classify(mail: ParsedMail, ctx: { inSupportThread: boolean }): Classification {
  const head = `${mail.subject}\n${mail.bodyText.slice(0, 600)}`;
  if (SECURITY.some((re) => re.test(head))) return { category: "security", reason: "security pattern" };

  if (ctx.inSupportThread) return { category: "support", reason: "reply in a support thread" };

  const bulk =
    "list-unsubscribe" in mail.headers || /^(bulk|list|junk)$/i.test(mail.headers["precedence"] ?? "");
  const transactional = TRANSACTIONAL.test(mail.subject);
  if (bulk && !transactional) return { category: "promo", reason: "bulk headers" };
  if (PROMO_SUBJECT.test(mail.subject) && !transactional) return { category: "promo", reason: "promo subject" };

  const local = mail.fromEmail.split("@")[0] ?? "";
  if (mail.recipient?.token) return { category: "support", reason: "sent to a reply address" };
  if (SUPPORT_SENDER.test(local)) return { category: "support", reason: "support sender" };
  if (SUPPORT_SUBJECT.test(mail.subject)) return { category: "support", reason: "ticket-style subject" };

  return { category: "update", reason: "default" };
}
