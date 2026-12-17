import type { Awaiting, Category, ThreadStatus } from "../ingest/types";
import type { ReplyBlockReason } from "../outbound/recipient";

export interface ThreadSummary {
  id: string;
  subject: string;
  category: Category;
  status: ThreadStatus;
  awaiting: Awaiting;
  senderName: string | null;
  senderEmail: string;
  senderDomain: string;
  companyId: string | null;
  lastMessageAt: string;
  preview: string;
  unreadCount: number;
  /** false = the From line was not verified. null or missing = older mail, nothing known. */
  senderVerified?: boolean | null;
  /** false when nobody can answer there (a no-reply sender). Missing means the API did not check. */
  canReply?: boolean;
  replyBlockedReason?: ReplyBlockReason;
}

export interface MessageView {
  id: string;
  direction: "inbound" | "outbound";
  category: Category | null;
  fromEmail: string | null;
  fromName: string | null;
  subject: string | null;
  bodyText: string;
  bodyHtml?: string | null;
  attachments: { name: string; contentType: string; size: number }[];
  read: boolean;
  createdAt: string;
  senderVerified?: boolean | null;
}

export interface ThreadFilter {
  category?: Category;
  status?: ThreadStatus;
  limit: number;
  /** ISO timestamp: return threads older than this (cursor for "load more"). */
  before?: string;
}

export interface ThreadCounts {
  support: { open: number; awaitingYou: number };
  update: number;
  promo: number;
  security: number;
  unreadMessages: number;
}

export interface CompanySummary {
  /** null when the sender isn't in the companies directory yet. */
  id: string | null;
  name: string;
  domain: string;
  threadCount: number;
  openCount: number;
  lastMessageAt: string;
}

export interface ThreadReadStore {
  listThreads(userId: string, filter: ThreadFilter): Promise<ThreadSummary[]>;
  getThread(userId: string, threadId: string): Promise<ThreadSummary | null>;
  listMessages(userId: string, threadId: string): Promise<MessageView[]>;
  markRead(userId: string, threadId: string): Promise<void>;
  /** Only support threads can be resolved or reopened. Returns null if not found or not a support thread. */
  setStatus(userId: string, threadId: string, status: "open" | "resolved"): Promise<ThreadSummary | null>;
  /** Marks the thread's sender address as safe. Returns null if the thread isn't the user's. */
  trustSender(userId: string, threadId: string): Promise<ThreadSummary | null>;
  /** Permanently deletes the thread and its messages. Returns false if the thread isn't the user's. */
  deleteThread(userId: string, threadId: string): Promise<boolean>;
  counts(userId: string): Promise<ThreadCounts>;
  companySummaries(userId: string): Promise<CompanySummary[]>;
}