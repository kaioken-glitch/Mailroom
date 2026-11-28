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
}

export interface OutboundEmail {
  from: string;
  to: string;
  subject: string;
  textBody: string;
  replyTo: string;
  inReplyTo?: string;
  references?: string;
}

export interface ReplyJob {
  requestId: string;
  userId: string;
  threadId: string;
  body: string;
  email: OutboundEmail;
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
  }): Promise<{ row: OutboundRow; created: boolean }>;
  findOutbound(userId: string, idempotencyKey: string): Promise<OutboundRow | null>;
  getOutboundStatus(requestId: string): Promise<OutboundStatus | null>;
  markOutbound(
    requestId: string,
    patch: { status: OutboundStatus; providerMessageId?: string; error?: string },
  ): Promise<void>;
  recordSentMessage(input: SentMessageInput): Promise<void>;
}