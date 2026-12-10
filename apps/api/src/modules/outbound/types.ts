import type { SendKind } from "./limits";

export type OutboundStatus = "pending" | "sent" | "failed" | "unknown" | "cancelled" | "duplicate";

export interface OutboundRow {
  id: string;
  threadId: string;
  status: OutboundStatus;
  bodyHash: string;
  providerMessageId?: string;
}

export interface ReplyContext {
  threadId: string;
  subject: string;
  senderEmail: string;
  senderName?: string;
  replyToken: string;
  username: string | null;
  lastMessageId?: string | null;
  lastReferences?: string | null;
  /** Where the latest inbound mail wants answers. Missing on older threads: use senderEmail. */
  replyAddress?: string | null;
}

export interface OutboundEmail {
  from: string;
  to: string;
  subject: string;
  textBody: string;
  replyTo: string;
  inReplyTo?: string;
  references?: string;
  cc?: string[];
  bcc?: string[];
}

export interface ReplyJob {
  requestId: string;
  userId: string;
  threadId: string;
  body: string;
  email: OutboundEmail;
  /** A brand-new conversation: if it is cancelled or rejected, its empty thread is removed. */
  compose?: boolean;
}

export interface Mailer {
  send(email: OutboundEmail): Promise<{ providerMessageId: string }>;
}

export interface SentMessageInput {
  userId: string;
  threadId: string;
  body: string;
  providerMessageId: string;
  inReplyTo?: string;
  references?: string;
}

export interface ReplyStore {
  getReplyContext(userId: string, threadId: string): Promise<ReplyContext | null>;
  createOutbound(input: {
    userId: string;
    threadId: string;
    idempotencyKey: string;
    bodyHash: string;
    kind?: SendKind;
  }): Promise<{ row: OutboundRow; created: boolean }>;
  findOutbound(userId: string, idempotencyKey: string): Promise<OutboundRow | null>;
  getOutboundStatus(requestId: string): Promise<OutboundStatus | null>;
  markOutbound(
    requestId: string,
    patch: { status: OutboundStatus; providerMessageId?: string; error?: string },
  ): Promise<void>;
  recordSentMessage(input: SentMessageInput): Promise<void>;
  /** Sends of this kind that were queued or went out since the given time (cancelled and failed ones do not count). */
  countOutboundSince(userId: string, since: Date, kind: SendKind): Promise<number>;
}

/** What starting a new conversation needs on top of replying. */
export interface ComposeStore extends ReplyStore {
  getUsername(userId: string): Promise<string | null>;
  /** A new thread for an email the user is starting. Replies to it come back through its reply token. */
  createComposeThread(input: { userId: string; to: string; subject: string }): Promise<{ threadId: string; replyToken: string }>;
  /** Removes a thread that never got a message (a duplicate request lost the race). */
  discardThread(userId: string, threadId: string): Promise<void>;
}