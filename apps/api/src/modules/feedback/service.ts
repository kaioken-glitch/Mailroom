import { logger } from "../../lib/logger";
import type { Mailer } from "../outbound/types";
import { buildIssue, buildSupportMail, refFor, shouldOpenIssue, type FeedbackContext, type FeedbackKind } from "./format";
import type { IssueClient } from "./github";

export interface FeedbackRow {
  id: string;
  kind: FeedbackKind;
  message: string;
  context: FeedbackContext;
  emailStatus: "pending" | "sent" | "failed";
  githubStatus: "pending" | "skipped" | "created" | "failed";
  githubIssueNumber: number | null;
}

export interface FeedbackStore {
  /** Saves a report. A second save with the same idempotency key returns the first one with created: false. */
  insert(input: {
    userId: string;
    kind: FeedbackKind;
    message: string;
    context: FeedbackContext;
    idempotencyKey: string;
  }): Promise<{ row: FeedbackRow; created: boolean }>;
  update(
    id: string,
    patch: Partial<Pick<FeedbackRow, "emailStatus" | "githubStatus" | "githubIssueNumber">> & { lastError?: string | null },
  ): Promise<void>;
  countSince(userId: string, since: Date): Promise<number>;
}

export interface FeedbackInput {
  userId: string;
  /** The reporter's own address. Goes only to the support inbox, never to GitHub. */
  email: string | undefined;
  kind: FeedbackKind;
  message: string;
  context: FeedbackContext;
  idempotencyKey: string;
}

export interface FeedbackResult {
  ref: string;
  emailed: boolean;
  issueOpened: boolean;
}

export class FeedbackLimitError extends Error {
  constructor(public readonly perDay: number) {
    super(`You can send ${perDay} reports a day. Try again tomorrow.`);
    this.name = "FeedbackLimitError";
  }
}

export class FeedbackDeliveryError extends Error {
  constructor() {
    super("We couldn't deliver your report. It's saved, please try again in a minute.");
    this.name = "FeedbackDeliveryError";
  }
}

export interface FeedbackServiceDeps {
  store: FeedbackStore;
  mailer: Mailer;
  /** Absent when no GitHub bot is configured: reports then go to the support inbox only. */
  issues?: IssueClient;
  /** Where support mail goes: the support account's Mailroom address, or any real inbox. */
  supportTo: string;
  /** The address support mail is sent from. Must be on a domain verified for sending. */
  supportFrom: string;
  perDay?: number;
  now?: () => number;
}

const DAY_MS = 86_400_000;
const errorText = (e: unknown): string => (e instanceof Error ? e.message : String(e)).slice(0, 300);

export function createFeedbackService({ store, mailer, issues, supportTo, supportFrom, perDay = 10, now = Date.now }: FeedbackServiceDeps) {
  return {
    async submit(input: FeedbackInput): Promise<FeedbackResult> {
      const { row, created } = await store.insert(input);
      const ref = refFor(row.id);

      // A repeat of a report that was already delivered just confirms it.
      const delivered = row.emailStatus === "sent" && row.githubStatus !== "pending" && row.githubStatus !== "failed";
      if (!created && delivered) return { ref, emailed: true, issueOpened: row.githubStatus === "created" };

      if (created && (await store.countSince(input.userId, new Date(now() - DAY_MS))) > perDay) {
        throw new FeedbackLimitError(perDay);
      }

      const report = { id: row.id, kind: row.kind, message: row.message, context: row.context };
      const wantsIssue = Boolean(issues) && shouldOpenIssue(row.kind, row.message);

      // The issue goes first so the support email can say which issue it belongs to.
      let issueNumber = row.githubIssueNumber ?? undefined;
      let githubStatus: FeedbackRow["githubStatus"] = wantsIssue ? row.githubStatus : "skipped";
      let lastError: string | null = null;
      if (wantsIssue && githubStatus !== "created" && issues) {
        try {
          const issue = await issues.create(buildIssue(report));
          issueNumber = issue.number;
          githubStatus = "created";
        } catch (err) {
          githubStatus = "failed";
          lastError = `github: ${errorText(err)}`;
          logger.warn({ err, ref }, "Could not open a GitHub issue for feedback");
        }
      }

      let emailStatus: FeedbackRow["emailStatus"] = row.emailStatus;
      if (emailStatus !== "sent") {
        try {
          const mail = buildSupportMail(report, input.email, issueNumber);
          await mailer.send({
            from: supportFrom,
            to: supportTo,
            subject: mail.subject,
            textBody: mail.textBody,
            // Replying from the support inbox goes straight to the person who reported it.
            replyTo: input.email ?? supportFrom,
          });
          emailStatus = "sent";
        } catch (err) {
          emailStatus = "failed";
          lastError = `${lastError ? `${lastError}; ` : ""}email: ${errorText(err)}`;
          logger.warn({ err, ref }, "Could not send the support email for feedback");
        }
      }

      await store.update(row.id, { emailStatus, githubStatus, githubIssueNumber: issueNumber ?? null, lastError });

      // The person is only told "sent" when someone will actually see it: the inbox or an issue.
      if (emailStatus !== "sent" && githubStatus !== "created") throw new FeedbackDeliveryError();
      return { ref, emailed: emailStatus === "sent", issueOpened: githubStatus === "created" };
    },
  };
}

export type FeedbackService = ReturnType<typeof createFeedbackService>;
