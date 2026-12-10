import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { ComposeStore, OutboundRow, OutboundStatus, ReplyContext } from "./types";

const statuses = ["pending", "sent", "failed", "unknown", "cancelled", "duplicate"] as const;

const threadRow = z.object({
  id: z.string(),
  subject: z.string(),
  sender_email: z.string(),
  sender_name: z.string().nullable(),
  reply_token: z.string(),
  reply_address: z.string().nullable().optional(),
});
const profileRow = z.object({ username: z.string().nullable() });
const lastRow = z.object({
  message_id_header: z.string().nullable(),
  references_header: z.string().nullable(),
});
const outboundRow = z.object({
  id: z.string(),
  thread_id: z.string(),
  status: z.enum(statuses),
  body_hash: z.string(),
  provider_message_id: z.string().nullable(),
});
const COLUMNS = "id, thread_id, status, body_hash, provider_message_id";

const toRow = (r: z.infer<typeof outboundRow>): OutboundRow => ({
  id: r.id,
  threadId: r.thread_id,
  status: r.status,
  bodyHash: r.body_hash,
  providerMessageId: r.provider_message_id ?? undefined,
});

export function createSupabaseReplyStore(sb: SupabaseClient): ComposeStore {
  const find = async (userId: string, idempotencyKey: string): Promise<OutboundRow | null> => {
    const { data, error } = await sb
      .from("outbound_requests")
      .select(COLUMNS)
      .eq("user_id", userId)
      .eq("idempotency_key", idempotencyKey)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ? toRow(outboundRow.parse(data)) : null;
  };

  return {
    async getReplyContext(userId, threadId): Promise<ReplyContext | null> {
      const t = await sb
        .from("threads")
        .select("id, subject, sender_email, sender_name, reply_token, reply_address")
        .eq("id", threadId)
        .eq("user_id", userId)
        .maybeSingle();
      if (t.error) throw new Error(t.error.message);
      if (!t.data) return null;
      const thread = threadRow.parse(t.data);

      const p = await sb.from("profiles").select("username").eq("id", userId).maybeSingle();
      if (p.error) throw new Error(p.error.message);

      const m = await sb
        .from("messages")
        .select("message_id_header, references_header")
        .eq("thread_id", threadId)
        .eq("user_id", userId)
        .eq("direction", "inbound")
        .not("message_id_header", "is", null)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (m.error) throw new Error(m.error.message);
      const last = m.data ? lastRow.parse(m.data) : null;

      return {
        threadId: thread.id,
        subject: thread.subject,
        senderEmail: thread.sender_email,
        senderName: thread.sender_name ?? undefined,
        replyToken: thread.reply_token,
        replyAddress: thread.reply_address ?? null,
        username: p.data ? profileRow.parse(p.data).username : null,
        lastMessageId: last?.message_id_header,
        lastReferences: last?.references_header,
      };
    },

    async createOutbound({ userId, threadId, idempotencyKey, bodyHash, kind }) {
      const ins = await sb
        .from("outbound_requests")
        .insert({
          user_id: userId,
          thread_id: threadId,
          idempotency_key: idempotencyKey,
          body_hash: bodyHash,
          kind: kind ?? "reply",
        })
        .select(COLUMNS)
        .single();
      if (!ins.error) return { row: toRow(outboundRow.parse(ins.data)), created: true };
      if (ins.error.code !== "23505") throw new Error(ins.error.message);

      const existing = await find(userId, idempotencyKey);
      if (!existing) throw new Error("Idempotency conflict without a matching row");
      return { row: existing, created: false };
    },

    findOutbound: find,

    async countOutboundSince(userId, since, kind) {
      const { count, error } = await sb
        .from("outbound_requests")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .eq("kind", kind)
        .in("status", ["pending", "sent", "unknown"])
        .gte("created_at", since.toISOString());
      if (error) throw new Error(error.message);
      return count ?? 0;
    },

    async getUsername(userId) {
      const { data, error } = await sb.from("profiles").select("username").eq("id", userId).maybeSingle();
      if (error) throw new Error(error.message);
      return data ? profileRow.parse(data).username : null;
    },

    async createComposeThread({ userId, to, subject }) {
      const domain = to.slice(to.lastIndexOf("@") + 1);
      const now = new Date().toISOString();
      const { data, error } = await sb
        .from("threads")
        .insert({
          user_id: userId,
          subject,
          normalized_subject: subject.trim().toLowerCase(),
          sender_email: to,
          sender_domain: domain,
          reply_address: to,
          category: "update",
          status: "update",
          awaiting: null,
          last_message_at: now,
        })
        .select("id, reply_token")
        .single();
      if (error) throw new Error(error.message);
      const row = z.object({ id: z.string(), reply_token: z.string() }).parse(data);
      return { threadId: row.id, replyToken: row.reply_token };
    },

    async discardThread(userId, threadId) {
      // Only a thread with no messages is removed, so this can never delete a real conversation.
      const { count, error } = await sb
        .from("messages")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .eq("thread_id", threadId);
      if (error) throw new Error(error.message);
      if ((count ?? 0) > 0) return;
      const del = await sb.from("threads").delete().eq("id", threadId).eq("user_id", userId);
      if (del.error) throw new Error(del.error.message);
    },

    async getOutboundStatus(requestId): Promise<OutboundStatus | null> {
      const { data, error } = await sb.from("outbound_requests").select("status").eq("id", requestId).maybeSingle();
      if (error) throw new Error(error.message);
      return data ? z.object({ status: z.enum(statuses) }).parse(data).status : null;
    },

    async markOutbound(requestId, patch) {
      const { error } = await sb
        .from("outbound_requests")
        .update({
          status: patch.status,
          provider_message_id: patch.providerMessageId ?? null,
          error: patch.error ?? null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", requestId);
      if (error) throw new Error(error.message);
    },

    async recordSentMessage(input) {
      const now = new Date().toISOString();
      const ins = await sb.from("messages").insert({
        thread_id: input.threadId,
        user_id: input.userId,
        direction: "outbound",
        body_text: input.body,
        provider_message_id: input.providerMessageId,
        in_reply_to: input.inReplyTo ?? null,
        references_header: input.references ?? null,
        created_at: now,
      });
      if (ins.error) throw new Error(ins.error.message);

      const upd = await sb
        .from("threads")
        .update({ last_message_at: now })
        .eq("id", input.threadId)
        .eq("user_id", input.userId);
      if (upd.error) throw new Error(upd.error.message);
    },
  };
}