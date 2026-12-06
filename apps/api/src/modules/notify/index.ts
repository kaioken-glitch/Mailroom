import type { Mailer } from "../outbound/types";
import type { ForwardMode, ParsedMail } from "../ingest/types";

const MAX_BODY = 5_000;

export interface SecurityForwarderDeps {
  mailer: Mailer;
  /** The user's personal address (the one they signed up with). null when it can't be found. */
  resolveEmail: (userId: string) => Promise<string | null>;
  /** Address on the app's own domain. "security@" is a reserved mailbox name, so no user can claim it. */
  from: string;
}

/**
 * Sends a security mail (login code, reset link, new-device alert) to the user's personal inbox.
 * Plain text only: no remote images, no tracking, nothing that can run.
 * "full": a copy of the message, for verified senders (codes are time-critical).
 * "alert": a short notice with no message content, for senders that could not be verified.
 */
export function createSecurityForwarder({ mailer, resolveEmail, from }: SecurityForwarderDeps) {
  return async ({ userId, mail, mode }: { userId: string; mail: ParsedMail; mode: ForwardMode }): Promise<void> => {
    const to = await resolveEmail(userId);
    if (!to) throw new Error("no_forward_address"); // recorded as a failed forward, so it is visible

    if (mode === "alert") {
      await mailer.send({
        from,
        to,
        replyTo: from,
        subject: "[Mailroom] Unverified security message waiting",
        textBody: [
          "Mailroom received a message that looks like a security message, but could not confirm who sent it.",
          "Its contents are not included here. Open Mailroom to review it.",
          "",
          `Claimed sender: ${mail.fromEmail.slice(0, 100)}`,
        ].join("\n"),
      });
      return;
    }

    const who = mail.fromName ? `${mail.fromName} <${mail.fromEmail}>` : mail.fromEmail;
    await mailer.send({
      from,
      to,
      replyTo: from,
      subject: `[Mailroom] ${mail.subject}`.slice(0, 200),
      textBody: [
        "Mailroom forwarded this because it looks like a security message.",
        `From: ${who}`,
        `Subject: ${mail.subject}`,
        "",
        mail.bodyText.slice(0, MAX_BODY),
      ].join("\n"),
    });
  };
}