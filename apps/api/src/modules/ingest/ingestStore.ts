import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { CompanyRow, IngestStore, ThreadRef } from "./types";

const categories = ["support", "update", "promo", "security"] as const;
const threadRef = z.object({ id: z.string(), category: z.enum(categories) });
const companyRow = z.object({ id: z.string(), name: z.string(), domain: z.string() });

const fail = (e: { message: string }) => new Error(e.message);
const DUPLICATE_INDEXES = ["messages_provider_id_key", "messages_user_id_message_id_header_key"];

/** Every query filters by user_id: the secret key bypasses RLS, so this is the only isolation. */
export function createSupabaseIngestStore(sb: SupabaseClient): IngestStore {
  const thread = async (userId: string, id: string): Promise<ThreadRef | null> => {
    const { data, error } = await sb.from("threads").select("id, category").eq("id", id).eq("user_id", userId).maybeSingle();
    if (error) throw fail(error);
    return data ? threadRef.parse(data) : null;
  };

  return {
    async findUserIdByUsername(username) {
      const { data, error } = await sb.from("profiles").select("id").eq("username", username.toLowerCase()).maybeSingle();
      if (error) throw fail(error);
      return data ? z.object({ id: z.string() }).parse(data).id : null;
    },

    async findCompaniesByDomains(userId, domains): Promise<CompanyRow[]> {
      const { data, error } = await sb
        .from("companies")
        .select("id, name, domain")
        .eq("user_id", userId)
        .in("domain", domains);
      if (error) throw fail(error);
      return z.array(companyRow).parse(data ?? []);
    },

    async isTrustedSender(userId, email) {
      const { data, error } = await sb
        .from("trusted_senders")
        .select("email")
        .eq("user_id", userId)
        .eq("email", email.toLowerCase())
        .limit(1);
      if (error) throw fail(error);
      return (data?.length ?? 0) > 0;
    },

    async hasMessage(userId, providerMessageId) {
      const { data, error } = await sb
        .from("messages")
        .select("id")
        .eq("user_id", userId)
        .eq("provider_message_id", providerMessageId)
        .limit(1);
      if (error) throw fail(error);
      return (data?.length ?? 0) > 0;
    },

    async findThreadByToken(userId, token) {
      const { data, error } = await sb
        .from("threads")
        .select("id, category")
        .eq("user_id", userId)
        .eq("reply_token", token)
        .maybeSingle();
      if (error) throw fail(error);
      return data ? threadRef.parse(data) : null;
    },

    async findThreadByMessageIds(userId, ids) {
      // Our own sent replies are stored by Postmark's id, which is the part of the Message-ID before "@".
      const locals = [...new Set(ids.map((id) => id.split("@")[0] ?? id))];
      for (const [column, values] of [
        ["message_id_header", ids],
        ["provider_message_id", locals],
      ] as const) {
        const { data, error } = await sb
          .from("messages")
          .select("thread_id")
          .eq("user_id", userId)
          .in(column, values)
          .order("created_at", { ascending: false })
          .limit(1);
        if (error) throw fail(error);
        const id = data?.[0] ? z.object({ thread_id: z.string() }).parse(data[0]).thread_id : null;
        if (id) return thread(userId, id);
      }
      return null;
    },

    async findRecentThread({ userId, senderDomain, normalizedSubject, since }) {
      const { data, error } = await sb
        .from("threads")
        .select("id, category")
        .eq("user_id", userId)
        .eq("sender_domain", senderDomain)
        .eq("normalized_subject", normalizedSubject)
        .in("category", ["support", "update"])
        .gte("last_message_at", since)
        .order("last_message_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw fail(error);
      return data ? threadRef.parse(data) : null;
    },

    async insertThread(t) {
      const { data, error } = await sb
        .from("threads")
        .insert({
          user_id: t.userId,
          company_id: t.companyId,
          subject: t.subject,
          normalized_subject: t.normalizedSubject,
          sender_email: t.senderEmail,
          sender_name: t.senderName,
          sender_domain: t.senderDomain,
          category: t.category,
          status: t.status,
          awaiting: t.awaiting,
          last_message_at: t.lastMessageAt,
          sender_verified: t.senderVerified,
          reply_address: t.replyAddress ?? null,
        })
        .select("id, category")
        .single();
      if (error) throw fail(error);
      return threadRef.parse(data);
    },

    async insertMessage({ userId, threadId, category, mail }) {
      const { data, error } = await sb
        .from("messages")
        .insert({
          thread_id: threadId,
          user_id: userId,
          direction: "inbound",
          category,
          from_email: mail.fromEmail,
          from_name: mail.fromName,
          reply_to: mail.replyTo ?? null,
          subject: mail.subject,
          body_text: mail.bodyText,
          body_html: mail.bodyHtml,
          preview: mail.preview,
          provider_message_id: mail.providerMessageId,
          message_id_header: mail.messageIdHeader,
          in_reply_to: mail.inReplyTo,
          references_header: mail.references,
          attachments: mail.attachments,
          sender_verified: mail.senderVerified,
          created_at: mail.receivedAt,
        })
        .select("id")
        .single();
      if (!error) return z.object({ id: z.string() }).parse(data);
      // Same Postmark id (a retried webhook) or same Message-ID header for this user (the same mail
      // delivered twice) both mean "already stored". Any other unique violation is a real problem.
      if (error.code === "23505" && DUPLICATE_INDEXES.some((name) => error.message.includes(name))) return null;
      throw fail(error);
    },

    async touchThread(userId, threadId, patch) {
      const { error } = await sb
        .from("threads")
        .update({
          last_message_at: patch.lastMessageAt,
          ...(patch.status ? { status: patch.status } : {}),
          ...(patch.awaiting !== undefined ? { awaiting: patch.awaiting } : {}),
          ...(patch.companyId ? { company_id: patch.companyId } : {}),
          ...(patch.senderVerified === false ? { sender_verified: false } : {}),
          ...(patch.replyAddress ? { reply_address: patch.replyAddress } : {}),
        })
        .eq("id", threadId)
        .eq("user_id", userId);
      if (error) throw fail(error);
    },

    async recordForward(userId, messageId, { status, error: errorText }) {
      const { error } = await sb
        .from("messages")
        .update({
          alert_status: status,
          forward_error: errorText ?? null,
          forwarded_at: status === "sent" ? new Date().toISOString() : null,
        })
        .eq("id", messageId)
        .eq("user_id", userId);
      if (error) throw fail(error);
    },

    async countForwardsSince(userId, since) {
      const { count, error } = await sb
        .from("messages")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .gte("forwarded_at", since.toISOString());
      if (error) throw fail(error);
      return count ?? 0;
    },
  };
}