import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { FeedbackStore } from "./service";

const row = z.object({
  id: z.string(),
  kind: z.enum(["bug", "ux", "idea", "other"]),
  message: z.string(),
  context: z.record(z.string(), z.unknown()).nullable().transform((v) => v ?? {}),
  email_status: z.enum(["pending", "sent", "failed"]),
  github_status: z.enum(["pending", "skipped", "created", "failed"]),
  github_issue_number: z.number().nullable(),
});

const COLUMNS = "id, kind, message, context, email_status, github_status, github_issue_number";

function toRow(data: unknown) {
  const r = row.parse(data);
  return {
    id: r.id,
    kind: r.kind,
    message: r.message,
    context: r.context as import("./format").FeedbackContext,
    emailStatus: r.email_status,
    githubStatus: r.github_status,
    githubIssueNumber: r.github_issue_number,
  };
}

export function createSupabaseFeedbackStore(sb: SupabaseClient): FeedbackStore {
  return {
    async insert({ userId, kind, message, context, idempotencyKey }) {
      const ins = await sb
        .from("feedback")
        .insert({ user_id: userId, kind, message, context, idempotency_key: idempotencyKey })
        .select(COLUMNS)
        .single();
      if (!ins.error) return { row: toRow(ins.data), created: true };
      // 23505 = unique violation: this key was already used, so return the earlier report.
      if (ins.error.code !== "23505") throw new Error(ins.error.message);
      const found = await sb.from("feedback").select(COLUMNS).eq("user_id", userId).eq("idempotency_key", idempotencyKey).single();
      if (found.error) throw new Error(found.error.message);
      return { row: toRow(found.data), created: false };
    },

    async update(id, patch) {
      const { error } = await sb
        .from("feedback")
        .update({
          ...(patch.emailStatus ? { email_status: patch.emailStatus } : {}),
          ...(patch.githubStatus ? { github_status: patch.githubStatus } : {}),
          ...(patch.githubIssueNumber !== undefined ? { github_issue_number: patch.githubIssueNumber } : {}),
          ...(patch.lastError !== undefined ? { last_error: patch.lastError } : {}),
        })
        .eq("id", id);
      if (error) throw new Error(error.message);
    },

    async countSince(userId, since) {
      const { count, error } = await sb
        .from("feedback")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .gte("created_at", since.toISOString());
      if (error) throw new Error(error.message);
      return count ?? 0;
    },
  };
}
