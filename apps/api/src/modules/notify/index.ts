import type { Mailer } from "../outbound/types";
import type { ParsedMail } from "../ingest/types";

const MAX_BODY = 5_000;

export interface SecurityForwarderDeps {
  mailer: Mailer;
  /** The user's personal address (the one they signed up with). null when it can't be found. */
  resolveEmail: (userId: string) => Promise<string | null>;
  /** Address on the app's own domain. "security@" is a reserved mailbox name, so no user can claim it. */
  from: string;
}

/**
 * Sends a copy of a security mail (login code, reset link, new-device alert) to the user's personal inbox.
 * Plain text only: no remote images, no tracking, nothing that can run. Mail whose sender could not be
 * verified is still forwarded, because a real code from a relayed sender looks exactly like that, but it
 * carries a warning at the top.
 */
export function createSecurityForwarder({ mailer, resolveEmail, from }: SecurityForwarderDeps) {
  return async ({ userId, mail }: { userId: string; mail: ParsedMail }): Promise<void> => {
    const to = await resolveEmail(userId);
    if (!to) return;

    const who = mail.fromName ? `${mail.fromName} <${mail.fromEmail}>` : mail.fromEmail;
    const warning = mail.senderVerified
      ? []
      : [
          "WARNING: Mailroom could not confirm who sent this message.",
          "Do not click links or share codes unless you are sure it is genuine.",
          "",
        ];
    const textBody = [
      "Mailroom forwarded this because it looks like a security message.",
      ...warning,
      `From: ${who}`,
      `Subject: ${mail.subject}`,
      "",
      mail.bodyText.slice(0, MAX_BODY),
    ].join("\n");

    await mailer.send({
      from,
      to,
      replyTo: from,
      subject: `${mail.senderVerified ? "[Mailroom]" : "[Mailroom - unverified]"} ${mail.subject}`.slice(0, 200),
      textBody,
    });
  };
}
