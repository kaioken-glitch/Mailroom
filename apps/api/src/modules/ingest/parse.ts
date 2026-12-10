import { postmarkInbound, type PostmarkInbound } from "../../lib/postmark";
import { dkimAuthorValid, isSenderVerified, spfExplicitlyFailed, trustedSpfHeader } from "./senderAuth";
import { sanitizeEmailHtml } from "./sanitizeHtml";
import { extractEmail } from "../outbound/recipient";
import type { ParsedMail } from "./types";

const MAX_BODY = 200_000;
const KEEP_HEADERS = new Set([
  "message-id",
  "in-reply-to",
  "references",
  "reply-to",
  "list-unsubscribe",
  "list-id",
  "precedence",
  "auto-submitted",
  "x-auto-response-suppress",
]);

export type ParseResult = { ok: true; mail: ParsedMail } | { ok: false; reason: string };

export function htmlToText(html: string): string {
  return html
    .replace(/<(style|script)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>|<\/(p|div|tr|li|h[1-6])>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n\s*\n+/g, "\n\n")
    .trim();
}

/** "<abc@x.com>" -> "abc@x.com" */
export const stripBrackets = (id: string) => id.trim().replace(/^<+|>+$/g, "");

/** Every Message-ID mentioned by In-Reply-To and References, most recent first. */
export function referencedIds(mail: Pick<ParsedMail, "inReplyTo" | "references">): string[] {
  const grab = (s: string | null) => (s ? (s.match(/<[^>]+>/g) ?? s.split(/\s+/)).map(stripBrackets).filter(Boolean) : []);
  return [...new Set([...grab(mail.inReplyTo), ...grab(mail.references).reverse()])].slice(0, 20);
}

function recipientOf(p: PostmarkInbound, domain: string): ParsedMail["recipient"] {
  const candidates = [p.OriginalRecipient, ...p.ToFull.map((a) => a.Email)].filter((c): c is string => Boolean(c));
  for (const c of candidates) {
    const at = c.lastIndexOf("@");
    if (at < 1 || c.slice(at + 1).trim().toLowerCase() !== domain.toLowerCase()) continue;
    const local = c.slice(0, at).trim().toLowerCase();
    const plus = local.indexOf("+");
    const username = plus === -1 ? local : local.slice(0, plus);
    const token = (plus === -1 ? "" : local.slice(plus + 1)) || p.MailboxHash?.toLowerCase() || null;
    if (USERNAME.test(username)) return { username, token };
  }
  return null;
}

/** Same shape the database enforces on profiles.username, so no wildcard or odd character gets as far as a query. */
const USERNAME = /^[a-z0-9][a-z0-9._-]{2,29}$/;

const oneLine = (s: string, max: number) => s.replace(/\s+/g, " ").trim().slice(0, max);

export function parseInbound(body: unknown, domain: string): ParseResult {
  const r = postmarkInbound.safeParse(body);
  if (!r.success) return { ok: false, reason: "payload does not match Postmark inbound format" };
  const p = r.data;

  const fromEmail = (p.FromFull?.Email ?? p.From ?? "").trim().toLowerCase();
  if (!fromEmail.includes("@")) return { ok: false, reason: "no sender address" };

  const headers: Record<string, string> = {};
  for (const h of p.Headers) {
    const name = h.Name.toLowerCase();
    if (KEEP_HEADERS.has(name)) headers[name] = h.Value.trim();
  }

  const spf = trustedSpfHeader(p.Headers);
  // A valid DKIM signature from the From domain proves the sender (and survives relays and forwards), so it
  // verifies the mail even when SPF belongs to the relay, and it outweighs an SPF failure.
  const dkimOk = dkimAuthorValid(p.Headers);
  const text = (p.TextBody?.trim() ? p.TextBody : htmlToText(p.HtmlBody ?? "")).slice(0, MAX_BODY);
  const bodyHtml = p.HtmlBody?.trim() ? sanitizeEmailHtml(p.HtmlBody.slice(0, MAX_BODY)) : null;
  const previewSource = p.StrippedTextReply?.trim() ? p.StrippedTextReply : text;
  const date = p.Date ? new Date(p.Date) : null;

  return {
    ok: true,
    mail: {
      providerMessageId: p.MessageID,
      messageIdHeader: headers["message-id"] ? stripBrackets(headers["message-id"]) : null,
      inReplyTo: headers["in-reply-to"] ?? null,
      references: headers["references"] ?? null,
      fromEmail,
      fromName: p.FromFull?.Name?.trim() || null,
      replyTo: extractEmail(p.ReplyTo) ?? extractEmail(headers["reply-to"]),
      recipient: recipientOf(p, domain),
      subject: oneLine(p.Subject ?? "", 300) || "(no subject)",
      bodyText: text,
      bodyHtml,
      preview: oneLine(previewSource, 160),
      receivedAt: date && !Number.isNaN(date.getTime()) ? date.toISOString() : new Date().toISOString(),
      senderVerified: isSenderVerified(spf, fromEmail) || dkimOk,
      spfFailed: spfExplicitlyFailed(spf) && !dkimOk,
      headers,
      attachments: p.Attachments.map((a) => ({ name: a.Name, contentType: a.ContentType, size: a.ContentLength })),
    },
  };
}