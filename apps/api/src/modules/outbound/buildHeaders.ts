const clean = (s: string) => s.replace(/[\r\n]+/g, " ").trim();
const wrap = (id: string) => {
  const t = clean(id);
  return t.startsWith("<") ? t : `<${t}>`;
};

export function parseIds(refs: string | null | undefined): string[] {
  return clean(refs ?? "")
    .split(/\s+/)
    .filter(Boolean)
    .map(wrap);
}

export interface HeaderInput {
  lastMessageId?: string | null;
  lastReferences?: string | null;
  username: string;
  replyToken: string;
  domain: string;
  maxReferences?: number;
}

export interface ThreadHeaders {
  inReplyTo?: string;
  references?: string;
  replyTo: string;
}

/** Threading headers so Zendesk, Freshdesk and Gmail keep the reply in the same conversation. */
export function buildHeaders(input: HeaderInput): ThreadHeaders {
  const max = input.maxReferences ?? 10;
  const last = input.lastMessageId ? wrap(input.lastMessageId) : undefined;
  const chain = [...new Set([...parseIds(input.lastReferences), ...(last ? [last] : [])])];
  // Keep the root of the conversation plus the most recent ids.
  const trimmed = chain.length > max ? [chain[0], ...chain.slice(-(max - 1))] : chain;

  return {
    inReplyTo: last,
    references: trimmed.length ? trimmed.join(" ") : undefined,
    replyTo: `${input.username}+${input.replyToken}@${input.domain}`,
  };
}

export function replySubject(subject: string): string {
  const s = clean(subject) || "(no subject)";
  return /^re:\s/i.test(s) ? s : `Re: ${s}`;
}