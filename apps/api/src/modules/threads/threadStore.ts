import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { logger } from "../../lib/logger";
import { sanitizeEmailHtml } from "../ingest/sanitizeHtml";
import type { Category, ThreadStatus } from "../ingest/types";
import { checkRecipient } from "../outbound/recipient";
import type { CompanySummary, MessageView, ThreadCounts, ThreadFilter, ThreadReadStore, ThreadSummary } from "./types";

type InboundHtmlLookup = (messageId: string) => Promise<string | null>;

const categories = ["support", "update", "promo", "security"] as const;
const statuses = ["open", "update", "resolved"] as const;

const listRow = z.object({
  id: z.string(),
  subject: z.string(),
  category: z.enum(categories),
  status: z.enum(statuses),
  awaiting: z.enum(["you", "company"]).nullable(),
  sender_name: z.string().nullable(),
  sender_email: z.string(),
  sender_domain: z.string(),
  company_id: z.string().nullable(),
  last_message_at: z.string(),
  preview: z.string().nullable(),
  unread_count: z.coerce.number(),
});
const COLUMNS =
  "id, subject, category, status, awaiting, sender_name, sender_email, sender_domain, company_id, last_message_at, preview, unread_count";

const toSummary = (r: z.infer<typeof listRow>): ThreadSummary => ({
  id: r.id,
  subject: r.subject,
  category: r.category,
  status: r.status,
  awaiting: r.awaiting,
  senderName: r.sender_name,
  senderEmail: r.sender_email,
  senderDomain: r.sender_domain,
  companyId: r.company_id,
  lastMessageAt: r.last_message_at,
  preview: r.preview ?? "",
  unreadCount: r.unread_count,
});

const messageRow = z.object({
  id: z.string(),
  direction: z.enum(["inbound", "outbound"]),
  category: z.enum(categories).nullable(),
  from_email: z.string().nullable(),
  from_name: z.string().nullable(),
  subject: z.string().nullable(),
  body_text: z.string(),
  body_html: z.string().nullable().optional(),
  provider_message_id: z.string().nullable().optional(),
  attachments: z.array(z.object({ name: z.string(), contentType: z.string(), size: z.number() })).nullable(),
  read_at: z.string().nullable(),
  created_at: z.string(),
  sender_verified: z.boolean().nullable().optional(),
});

const fail = (e: { message: string }) => new Error(e.message);

/** The secret key bypasses RLS, so every query here filters by user_id. */
export function createSupabaseThreadStore(
  sb: SupabaseClient,
  options: { lookupInboundHtml?: InboundHtmlLookup; /** The app's mail domain: replying to an address on it is refused. */ appDomain?: string } = {},
): ThreadReadStore {
  // thread_list is a view without the verification flag, so the flag is read from the threads table.
  // Both reads run at the same time: one round trip of waiting instead of two.
  const flagRow = z.object({
    id: z.string(),
    sender_verified: z.boolean().nullable(),
    reply_address: z.string().nullable().optional(),
  });
  const FLAG_COLUMNS = "id, sender_verified, reply_address";

  /** Can a reply to this thread reach anyone? Older threads have no reply_address and fall back to the sender. */
  const replyState = (summary: ThreadSummary, replyAddress: string | null | undefined) => {
    const check = checkRecipient(replyAddress ?? summary.senderEmail, options.appDomain ?? "");
    return check.ok ? { canReply: true } : { canReply: false, replyBlockedReason: check.reason };
  };

  const one = async (userId: string, threadId: string): Promise<ThreadSummary | null> => {
    const [view, flag] = await Promise.all([
      sb.from("thread_list").select(COLUMNS).eq("user_id", userId).eq("id", threadId).maybeSingle(),
      sb.from("threads").select(FLAG_COLUMNS).eq("user_id", userId).eq("id", threadId).maybeSingle(),
    ]);
    if (view.error) throw fail(view.error);
    if (flag.error) throw fail(flag.error);
    if (!view.data) return null;
    const summary = toSummary(listRow.parse(view.data));
    const flags = flag.data ? flagRow.parse(flag.data) : null;
    return { ...summary, senderVerified: flags ? flags.sender_verified : null, ...replyState(summary, flags?.reply_address) };
  };

  const count = async (build: (q: ReturnType<typeof base>) => ReturnType<typeof base>): Promise<number> => {
    const { count: n, error } = await build(base());
    if (error) throw fail(error);
    return n ?? 0;
  };
  let countsRpc = true;
  const base = () => sb.from("threads").select("id", { count: "exact", head: true });

  return {
    async listThreads(userId, f: ThreadFilter) {
      let q = sb.from("thread_list").select(COLUMNS).eq("user_id", userId);
      let flags = sb.from("threads").select(FLAG_COLUMNS).eq("user_id", userId);
      if (f.category) {
        q = q.eq("category", f.category);
        flags = flags.eq("category", f.category);
      }
      if (f.status) {
        q = q.eq("status", f.status);
        flags = flags.eq("status", f.status);
      }
      if (f.before) {
        q = q.lt("last_message_at", f.before);
        flags = flags.lt("last_message_at", f.before);
      }
      const [list, flagRows] = await Promise.all([
        q.order("last_message_at", { ascending: false }).limit(f.limit),
        flags.order("last_message_at", { ascending: false }).limit(f.limit),
      ]);
      if (list.error) throw fail(list.error);
      if (flagRows.error) throw fail(flagRows.error);
      const flagsById = new Map(z.array(flagRow).parse(flagRows.data ?? []).map((r) => [r.id, r]));
      return z
        .array(listRow)
        .parse(list.data ?? [])
        .map((r) => {
          const summary = toSummary(r);
          const flags = flagsById.get(r.id);
          return { ...summary, senderVerified: flags?.sender_verified ?? null, ...replyState(summary, flags?.reply_address) };
        });
    },

    getThread: one,

    async listMessages(userId, threadId): Promise<MessageView[]> {
      const { data, error } = await sb
        .from("messages")
        .select("id, direction, category, from_email, from_name, subject, body_text, body_html, provider_message_id, attachments, read_at, created_at, sender_verified")
        .eq("user_id", userId)
        .eq("thread_id", threadId)
        .order("created_at", { ascending: true });
      if (error) throw fail(error);
      const rows = z.array(messageRow).parse(data ?? []);
      return Promise.all(
        rows.map(async (m): Promise<MessageView> => {
          let bodyHtml = m.body_html ?? null;
          if (bodyHtml === null && m.direction === "inbound" && m.provider_message_id && options.lookupInboundHtml) {
            let originalHtml: string | null = null;
            try {
              originalHtml = await options.lookupInboundHtml(m.provider_message_id);
            } catch (lookupError) {
              logger.warn({ err: lookupError, messageId: m.id }, "Unable to retrieve original inbound HTML");
            }

            if (originalHtml !== null) {
              bodyHtml = sanitizeEmailHtml(originalHtml.slice(0, 200_000));
              const { error: updateError } = await sb
                .from("messages")
                .update({ body_html: bodyHtml })
                .eq("id", m.id)
                .eq("user_id", userId)
                .is("body_html", null);
              if (updateError) throw fail(updateError);
            }
          }

          return {
            id: m.id,
            direction: m.direction,
            category: m.category,
            fromEmail: m.from_email,
            fromName: m.from_name,
            subject: m.subject,
            bodyText: m.body_text,
            bodyHtml,
            attachments: m.attachments ?? [],
            // Outbound messages are the user's own; never "unread".
            read: m.direction === "outbound" || m.read_at !== null,
            createdAt: m.created_at,
            senderVerified: m.direction === "outbound" ? null : (m.sender_verified ?? null),
          };
        }),
      );
    },

    async markRead(userId, threadId) {
      const { error } = await sb
        .from("messages")
        .update({ read_at: new Date().toISOString() })
        .eq("user_id", userId)
        .eq("thread_id", threadId)
        .eq("direction", "inbound")
        .is("read_at", null);
      if (error) throw fail(error);
    },

    async setStatus(userId, threadId, status: Exclude<ThreadStatus, "update">) {
      const { data, error } = await sb
        .from("threads")
        .update({ status })
        .eq("id", threadId)
        .eq("user_id", userId)
        .eq("category", "support")
        .select("id");
      if (error) throw fail(error);
      return data?.length ? one(userId, threadId) : null;
    },

    async trustSender(userId, threadId) {
      const { data, error } = await sb.from("threads").select("sender_email").eq("id", threadId).eq("user_id", userId).maybeSingle();
      if (error) throw fail(error);
      if (!data) return null;
      const email = z.object({ sender_email: z.string() }).parse(data).sender_email.trim().toLowerCase();

      const saved = await sb.from("trusted_senders").upsert({ user_id: userId, email }, { onConflict: "user_id,email" });
      if (saved.error) throw fail(saved.error);

      // The user vouched for this address, so its messages in this thread stop being flagged.
      const fixed = await sb
        .from("messages")
        .update({ sender_verified: true })
        .eq("user_id", userId)
        .eq("thread_id", threadId)
        .eq("direction", "inbound")
        .eq("from_email", email);
      if (fixed.error) throw fail(fixed.error);

      // A different, still-unverified sender in the same thread keeps the whole thread flagged.
      const left = await sb
        .from("messages")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .eq("thread_id", threadId)
        .eq("direction", "inbound")
        .eq("sender_verified", false);
      if (left.error) throw fail(left.error);
      if ((left.count ?? 0) === 0) {
        const t = await sb.from("threads").update({ sender_verified: true }).eq("id", threadId).eq("user_id", userId);
        if (t.error) throw fail(t.error);
      }
      return one(userId, threadId);
    },

    async deleteThread(userId, threadId) {
      // messages and outbound_requests reference threads with ON DELETE CASCADE, so this removes them too.
      // Filtering by user_id is what keeps the secret key from deleting someone else's thread.
      const { data, error } = await sb.from("threads").delete().eq("id", threadId).eq("user_id", userId).select("id");
      if (error) throw fail(error);
      return (data?.length ?? 0) > 0;
    },

    async counts(userId): Promise<ThreadCounts> {
      // One database call instead of six. Falls back to the slow path until sql/008 has been run.
      if (countsRpc) {
        const fast = await sb.rpc("thread_counts", { p_user: userId });
        const parsed = fast.error
          ? null
          : z
              .object({
                open: z.coerce.number(),
                awaitingYou: z.coerce.number(),
                update: z.coerce.number(),
                promo: z.coerce.number(),
                security: z.coerce.number(),
                unread: z.coerce.number(),
              })
              .safeParse(fast.data);
        if (parsed?.success) {
          const c = parsed.data;
          return { support: { open: c.open, awaitingYou: c.awaitingYou }, update: c.update, promo: c.promo, security: c.security, unreadMessages: c.unread };
        }
        countsRpc = false;
        logger.warn({ err: fast.error }, "thread_counts() unavailable; using the slower count queries (run sql/008)");
      }

      const cat = (c: Category) => count((q) => q.eq("user_id", userId).eq("category", c));
      const [open, awaitingYou, update, promo, security, unread] = await Promise.all([
        count((q) => q.eq("user_id", userId).eq("category", "support").eq("status", "open")),
        count((q) => q.eq("user_id", userId).eq("category", "support").eq("status", "open").eq("awaiting", "you")),
        cat("update"),
        cat("promo"),
        cat("security"),
        (async () => {
          const { count: n, error } = await sb
            .from("messages")
            .select("id", { count: "exact", head: true })
            .eq("user_id", userId)
            .eq("direction", "inbound")
            .is("read_at", null);
          if (error) throw fail(error);
          return n ?? 0;
        })(),
      ]);
      return { support: { open, awaitingYou }, update, promo, security, unreadMessages: unread };
    },

    async companySummaries(userId): Promise<CompanySummary[]> {
      // Aggregated in code: fine for an MVP inbox. Move to a SQL view if a user ever has tens of thousands of threads.
      const { data, error } = await sb
        .from("threads")
        .select("company_id, sender_domain, status, category, last_message_at")
        .eq("user_id", userId)
        .order("last_message_at", { ascending: false })
        .limit(2000);
      if (error) throw fail(error);
      const rows = z
        .array(
          z.object({
            company_id: z.string().nullable(),
            sender_domain: z.string(),
            status: z.enum(statuses),
            category: z.enum(categories),
            last_message_at: z.string(),
          }),
        )
        .parse(data ?? []);

      const groups = new Map<string, CompanySummary>();
      for (const r of rows) {
        const key = r.company_id ?? `domain:${r.sender_domain}`;
        const g = groups.get(key) ?? {
          id: r.company_id,
          name: r.sender_domain,
          domain: r.sender_domain,
          threadCount: 0,
          openCount: 0,
          lastMessageAt: r.last_message_at,
        };
        g.threadCount += 1;
        if (r.category === "support" && r.status === "open") g.openCount += 1;
        groups.set(key, g);
      }

      const ids = [...groups.values()].flatMap((g) => (g.id ? [g.id] : []));
      if (ids.length) {
        const c = await sb.from("companies").select("id, name, domain").in("id", ids);
        if (c.error) throw fail(c.error);
        for (const row of z.array(z.object({ id: z.string(), name: z.string(), domain: z.string() })).parse(c.data ?? [])) {
          const g = groups.get(row.id);
          if (g) {
            g.name = row.name;
            g.domain = row.domain;
          }
        }
      }
      return [...groups.values()];
    },
  };
}
