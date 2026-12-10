import type { IssueDraft } from "../../src/modules/feedback/format";
import type { IssueClient } from "../../src/modules/feedback/github";
import type { FeedbackRow, FeedbackStore } from "../../src/modules/feedback/service";
import type { Mailer, OutboundEmail } from "../../src/modules/outbound/types";

export function fakeFeedbackStore(opts: { countToday?: number } = {}) {
  const rows = new Map<string, FeedbackRow & { userId: string; key: string; lastError?: string | null }>();
  const store: FeedbackStore = {
    insert: ({ userId, kind, message, context, idempotencyKey }) => {
      const found = [...rows.values()].find((r) => r.userId === userId && r.key === idempotencyKey);
      if (found) return Promise.resolve({ row: found, created: false });
      const row = {
        id: `00000000-0000-4000-8000-${String(rows.size + 1).padStart(12, "0")}`,
        kind, message, context, userId, key: idempotencyKey,
        emailStatus: "pending" as const, githubStatus: "pending" as const, githubIssueNumber: null,
      };
      rows.set(row.id, row);
      return Promise.resolve({ row, created: true });
    },
    update: (id, patch) => {
      const r = rows.get(id);
      if (r) Object.assign(r, patch);
      return Promise.resolve();
    },
    countSince: () => Promise.resolve((opts.countToday ?? 0) + rows.size),
  };
  return { store, rows };
}

export function fakeMailer(fail = false) {
  const sent: OutboundEmail[] = [];
  const mailer: Mailer = {
    send: (e) => (fail ? Promise.reject(new Error("postmark down")) : (sent.push(e), Promise.resolve({ providerMessageId: "pm" }))),
  };
  return { mailer, sent };
}

export function fakeIssues(fail = false) {
  const created: IssueDraft[] = [];
  const issues: IssueClient = {
    create: (d) => (fail ? Promise.reject(new Error("GitHub 502: Bad gateway")) : (created.push(d), Promise.resolve({ number: created.length + 40, url: "https://github.com/o/r/issues/1" }))),
  };
  return { issues, created };
}
