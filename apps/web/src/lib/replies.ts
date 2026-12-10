import type { Status } from "../mocks/data";
import { defaultTemplates } from "./replyDefaults";
import type { Settings } from "./settings";

export interface ReplyContext {
  company: string;
  subject: string;
  userName: string;
  daysWaiting: number;
  status: Status;
  awaiting: "you" | "company" | null;
  /** Which kind of conversation this is, so a support nudge is not offered on a delivery update. */
  category?: "support" | "updates";
}

export interface When {
  awaiting?: "you" | "company";
  category?: "support" | "updates";
  status?: Status[];
  minDays?: number;
}

export interface ReplyTemplate {
  id: string;
  label: string;
  body: string;
  when?: When;
  custom?: boolean;
}

export const VARIABLES = [
  { key: "company", hint: "Company name" },
  { key: "subject", hint: "Ticket subject" },
  { key: "ref", hint: "Reference such as #4821" },
  { key: "name", hint: "Your name" },
  { key: "days", hint: "Days waiting" },
] as const;

const VAR = /\{\{\s*(\w+)(?:\s*\|\s*([^}]*?))?\s*\}\}/g;
const PLACEHOLDER = /\[[A-Za-z_]\w*\]/g;

function values(ctx: ReplyContext): Record<string, string | undefined> {
  return {
    company: ctx.company,
    subject: ctx.subject,
    name: ctx.userName,
    ref: ctx.subject.match(/#\s?[\w-]+/)?.[0].replace(/\s/g, ""),
    days: ctx.daysWaiting > 0 ? String(ctx.daysWaiting) : undefined,
  };
}

/** Fills {{variables}}. Unknown or missing ones become [blanks] unless they have a fallback. */
export function render(body: string, ctx: ReplyContext): string {
  const v = values(ctx);
  return body.replace(VAR, (_match: string, key: string, fallback: string | undefined) =>
    v[key] || (fallback !== undefined ? fallback.trim() : `[${key}]`),
  );
}

export const placeholders = (text: string): string[] => [...new Set(text.match(PLACEHOLDER) ?? [])];

export function compose(body: string, ctx: ReplyContext, frame: boolean, signature: string): string {
  const parts = [
    frame && "Hello {{company}} team,",
    body,
    frame && "Kind regards,\n{{name}}",
    signature.trim(),
  ].filter(Boolean) as string[];
  return render(parts.join("\n\n"), ctx);
}

export function allTemplates(s: Pick<Settings, "hiddenTemplates" | "customTemplates">): ReplyTemplate[] {
  const base = defaultTemplates.filter((t) => !s.hiddenTemplates.includes(t.id));
  const mine = s.customTemplates
    .filter((c) => c.label.trim() && c.body.trim())
    .map((c) => ({ id: c.id, label: c.label, body: c.body, custom: true }));
  return [...mine, ...base];
}

export function fits(t: ReplyTemplate, ctx: ReplyContext): boolean {
  const w = t.when;
  if (!w) return !!t.custom;
  if (w.category && ctx.category && w.category !== ctx.category) return false;
  if (w.awaiting && ctx.awaiting !== w.awaiting) return false;
  if (w.status && !w.status.includes(ctx.status)) return false;
  if (w.minDays !== undefined && ctx.daysWaiting < w.minDays) return false;
  return true;
}

export function split(templates: ReplyTemplate[], ctx: ReplyContext) {
  const suggested: ReplyTemplate[] = [];
  const more: ReplyTemplate[] = [];
  for (const t of templates) (fits(t, ctx) ? suggested : more).push(t);
  return { suggested, more };
}