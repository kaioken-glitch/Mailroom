import { logger } from "../../lib/logger";
import { fallbackDomain, matchCompany } from "./matchCompany";
import { matchThread, normalizeSubject } from "./matchThread";
import { classify } from "./safetyNet";
import { chooseReplyAddress } from "../outbound/recipient";
import type { AlertStatus, ForwardMode, IngestStore, ParsedMail } from "./types";

export type IngestResult =
  | { status: "dropped"; reason: "no_app_address" | "unknown_recipient" }
  | { status: "duplicate" }
  | { status: "stored"; threadId: string; category: string; newThread: boolean };

export interface ProcessDeps {
  store: IngestStore;
  now?: Date;
  /** Called after a security mail (login code, reset link) is stored. Failures are recorded, never thrown. */
  onSecurityMail?: (info: { userId: string; mail: ParsedMail; mode: ForwardMode }) => Promise<void>;
  /** Called after a security mail is stored. Runs in the background; failures are logged, never thrown. */
  onLinks?: (job: { userId: string; threadId: string; messageId: string; mail: ParsedMail }) => Promise<void>;
}

const MAX_FORWARDS_PER_HOUR = 10;

/**
 * Handles one inbound mail. Permanent problems (unknown address) resolve normally so Postmark
 * stops retrying; transient ones (database down) throw, so the webhook returns 5xx and Postmark retries.
 * Logs ids and categories only, never addresses, subjects or bodies.
 */
export async function processInbound(deps: ProcessDeps, received: ParsedMail): Promise<IngestResult> {
  const { store } = deps;
  let mail = received;

  if (!mail.recipient) {
    logger.warn({ reason: "no_app_address" }, "inbound mail dropped");
    return { status: "dropped", reason: "no_app_address" };
  }
  const userId = await store.findUserIdByUsername(mail.recipient.username);
  if (!userId) {
    logger.warn({ reason: "unknown_recipient" }, "inbound mail dropped");
    return { status: "dropped", reason: "unknown_recipient" };
  }

  if (await store.hasMessage(userId, mail.providerMessageId)) {
    logger.info({ userId }, "inbound mail ignored: already stored");
    return { status: "duplicate" };
  }

  // Mail relayed through a bulk sender (SendGrid, Zendesk...) fails the strict SPF check even when it is genuine.
  // A sender the user marked safe is accepted instead, unless SPF explicitly failed (which points to forgery).
  if (!mail.senderVerified && !mail.spfFailed && (await store.isTrustedSender(userId, mail.fromEmail))) {
    mail = { ...mail, senderVerified: true };
  }

  // An unverified From line must not borrow a saved company's name, logo or settings.
  const { company, senderDomain } = mail.senderVerified
    ? await matchCompany(store, userId, mail.fromEmail)
    : { company: null, senderDomain: fallbackDomain(mail.fromEmail) };
  const existing = await matchThread(store, { userId, mail, senderDomain, now: deps.now });
  const { category, reason } = classify(mail, { inSupportThread: existing?.category === "support" });

  const isSupport = category === "support";
  const replyAddress = chooseReplyAddress(mail.replyTo, mail.fromEmail);
  const thread =
    existing ??
    (await store.insertThread({
      userId,
      companyId: company?.id ?? null,
      subject: mail.subject,
      normalizedSubject: normalizeSubject(mail.subject),
      senderEmail: mail.fromEmail,
      senderName: mail.fromName,
      senderDomain,
      category,
      status: isSupport ? "open" : "update",
      awaiting: isSupport ? "you" : null,
      lastMessageAt: mail.receivedAt,
      senderVerified: mail.senderVerified,
      replyAddress,
    }));

  const inserted = await store.insertMessage({ userId, threadId: thread.id, category, mail });
  if (!inserted) return { status: "duplicate" };

  if (existing) {
    // A company reply on a support thread reopens it and puts the ball back with the user.
    await store.touchThread(userId, thread.id, {
      lastMessageAt: mail.receivedAt,
      ...(existing.category === "support" ? { status: "open" as const, awaiting: "you" as const } : {}),
      ...(company ? { companyId: company.id } : {}),
      ...(mail.senderVerified ? {} : { senderVerified: false as const }),
      // Only verified mail may change where replies go: a forged Reply-To must not redirect a real conversation.
      ...(mail.senderVerified && replyAddress ? { replyAddress } : {}),
    });
  }

  logger.info({ userId, threadId: thread.id, category, reason, newThread: !existing, senderVerified: mail.senderVerified }, "inbound mail stored");

  // Link checks can take many seconds, so they run in the background and never delay Postmark's 200.
  if (category === "security" && deps.onLinks) {
    void (async () => {
      try {
        await deps.onLinks!({ userId, threadId: thread.id, messageId: inserted.id, mail });
      } catch (err) {
        logger.warn({ err, userId, threadId: thread.id }, "link checks failed");
      }
    })();
  }

  // Codes and sign-in links are time-critical, so they are also sent to the user's personal inbox.
  // The mail is already stored, so nothing here may throw: a failed send must not make Postmark retry.
  // Verified senders get the full text; unverified ones get a short alert with no content; SPF failures
  // (likely forgery) are not forwarded at all and stay in Mailroom.
  if (category === "security" && deps.onSecurityMail) {
    const messageId = inserted.id;
    const record = async (status: AlertStatus, error?: string) => {
      try {
        await store.recordForward(userId, messageId, { status, ...(error ? { error } : {}) });
      } catch (err) {
        logger.warn({ err, userId, threadId: thread.id }, "recording forward result failed");
      }
    };

    try {
      if (mail.spfFailed) {
        await record("blocked_spf");
      } else {
        const since = new Date((deps.now ?? new Date()).getTime() - 3_600_000);
        if ((await store.countForwardsSince(userId, since)) >= MAX_FORWARDS_PER_HOUR) {
          await record("rate_limited");
        } else {
          try {
            await deps.onSecurityMail({ userId, mail, mode: mail.senderVerified ? "full" : "alert" });
            await record("sent");
          } catch (err) {
            logger.warn({ err, userId, threadId: thread.id }, "security mail forward failed");
            await record("failed", err instanceof Error ? err.message.slice(0, 300) : "unknown");
          }
        }
      }
    } catch (err) {
      // e.g. the rate-limit count query failed. The mail is stored; log it and move on.
      logger.warn({ err, userId, threadId: thread.id }, "security forward check failed");
    }
  }
  return { status: "stored", threadId: thread.id, category, newThread: !existing };
}