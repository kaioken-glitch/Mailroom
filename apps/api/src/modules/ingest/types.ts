export type Category = "support" | "update" | "promo" | "security";
export type ThreadStatus = "open" | "update" | "resolved";
export type Awaiting = "you" | "company" | null;

/** "full": a copy of the message. "alert": a short notice with no message content. */
export type ForwardMode = "full" | "alert";
export type AlertStatus = "sent" | "failed" | "blocked_spf" | "rate_limited";

export interface ParsedMail {
  providerMessageId: string;
  messageIdHeader: string | null;
  inReplyTo: string | null;
  references: string | null;
  fromEmail: string;
  fromName: string | null;
  /** Where the sender wants answers (Reply-To), when it is a usable address. */
  replyTo?: string | null;
  /** The app address the mail was sent to: username, plus the reply token if the address carried one. */
  recipient: { username: string; token: string | null } | null;
  subject: string;
  bodyText: string;
  bodyHtml: string | null;
  preview: string;
  receivedAt: string;
  /**
   * True only when Postmark's own SPF check passed for a domain that matches the From address.
   * Anything else (no result, fail, or a different domain) is false: the From line may be forged.
   */
  senderVerified: boolean;
  /** True when Postmark's SPF check explicitly failed or softfailed. A user-trusted sender is never accepted then. */
  spfFailed?: boolean;
  /** Lower-cased header names. Only the ones the classifier needs. */
  headers: Record<string, string>;
  attachments: { name: string; contentType: string; size: number }[];
}

export interface CompanyRow {
  id: string;
  name: string;
  domain: string;
}

export interface ThreadRef {
  id: string;
  category: Category;
}

export interface NewThread {
  userId: string;
  companyId: string | null;
  subject: string;
  normalizedSubject: string;
  senderEmail: string;
  senderName: string | null;
  senderDomain: string;
  category: Category;
  status: ThreadStatus;
  awaiting: Awaiting;
  lastMessageAt: string;
  senderVerified: boolean;
  /** Where a reply should go: the mail's Reply-To when it is a real mailbox, else its From address. */
  replyAddress?: string | null;
}

export interface NewInboundMessage {
  userId: string;
  threadId: string;
  category: Category;
  mail: ParsedMail;
}

export interface IngestStore {
  findUserIdByUsername(username: string): Promise<string | null>;
  /** The user's own companies only; companies are per-user rows. */
  findCompaniesByDomains(userId: string, domains: string[]): Promise<CompanyRow[]>;
  hasMessage(userId: string, providerMessageId: string): Promise<boolean>;
  /** True when the user marked this exact sender address as safe. */
  isTrustedSender(userId: string, email: string): Promise<boolean>;
  findThreadByToken(userId: string, token: string): Promise<ThreadRef | null>;
  /** Matches earlier messages by Message-ID header (full ids) or by provider id (the part before "@"). */
  findThreadByMessageIds(userId: string, ids: string[]): Promise<ThreadRef | null>;
  findRecentThread(input: {
    userId: string;
    senderDomain: string;
    normalizedSubject: string;
    since: string;
  }): Promise<ThreadRef | null>;
  insertThread(thread: NewThread): Promise<ThreadRef>;
  /** Returns the new message's id, or null when it was already stored (a retried webhook). */
  insertMessage(message: NewInboundMessage): Promise<{ id: string } | null>;
  touchThread(
    userId: string,
    threadId: string,
    patch: {
      lastMessageAt: string;
      status?: ThreadStatus;
      awaiting?: Awaiting;
      companyId?: string;
      /** Only ever set to false: one unverified message taints the thread. */
      senderVerified?: false;
      /** Set only from verified mail, so a forged Reply-To can never redirect an existing conversation. */
      replyAddress?: string;
    },
  ): Promise<void>;
  /** Records what happened to the personal-inbox copy of a security mail. */
  recordForward(userId: string, messageId: string, result: { status: AlertStatus; error?: string }): Promise<void>;
  /** How many forwards were successfully sent to this user since the given time. */
  countForwardsSince(userId: string, since: Date): Promise<number>;
}