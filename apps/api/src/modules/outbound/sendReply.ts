import { ServerClient } from "postmark";
import { AmbiguousError } from "./debouncer";
import type { Mailer, OutboundEmail } from "./types";
import { randomUUID } from "node:crypto";
import { logger } from "../../lib/logger";

function httpStatus(err: unknown): number | undefined {
  if (typeof err === "object" && err !== null && "statusCode" in err) {
    const status = err.statusCode;
    return typeof status === "number" ? status : undefined;
  }
  return undefined;
}

/** A 4xx means the provider rejected the email, so nothing was sent. Anything else may have gone out. */
export function classifySendError(err: unknown): Error {
  const status = httpStatus(err);
  if (status !== undefined && status >= 400 && status < 500) {
    return err instanceof Error ? err : new Error("Email rejected by provider");
  }
  return new AmbiguousError(err instanceof Error ? err.message : "Email send outcome unknown");
}

export function createPostmarkMailer(token: string, stream = "outbound"): Mailer {
  const client = new ServerClient(token, { timeout: 15 });
  return {
    async send(email: OutboundEmail) {
      try {
        const res = await client.sendEmail({
          From: email.from,
          To: email.to,
          Subject: email.subject,
          TextBody: email.textBody,
          ReplyTo: email.replyTo,
          ...(email.cc?.length ? { Cc: email.cc.join(",") } : {}),
          ...(email.bcc?.length ? { Bcc: email.bcc.join(",") } : {}),
          MessageStream: stream,
          Headers: [
            ...(email.inReplyTo ? [{ Name: "In-Reply-To", Value: email.inReplyTo }] : []),
            ...(email.references ? [{ Name: "References", Value: email.references }] : []),
          ],
        });
        return { providerMessageId: res.MessageID };
      } catch (err) {
        throw classifySendError(err);
      }
    },
  };
}

export function createLogMailer(): Mailer {
  return {
    send(email: OutboundEmail) {
      logger.info({ email }, "DRY RUN: email not sent");
      return Promise.resolve({ providerMessageId: `dry-run-${randomUUID()}` });
    },
  };
}