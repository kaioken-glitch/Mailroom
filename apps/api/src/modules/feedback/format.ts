/** Turns a report into a GitHub issue and a support email. Pure functions, no network. */

export type FeedbackKind = "bug" | "ux" | "idea" | "other";

export interface FeedbackContext {
  /** The page the person was on, with ids removed, e.g. "/ticket/:id". */
  route?: string;
  theme?: string;
  style?: string;
  viewport?: string;
  platform?: string;
  userAgent?: string;
  target?: "web" | "desktop";
}

export interface FeedbackReport {
  id: string;
  kind: FeedbackKind;
  message: string;
  context: FeedbackContext;
}

export const KIND_LABEL: Record<FeedbackKind, string> = {
  bug: "Bug",
  ux: "UI/UX",
  idea: "Idea",
  other: "Feedback",
};

/** A short reference both the email and the issue carry, so one can be matched to the other. */
export const refFor = (id: string): string => `fb_${id.replace(/-/g, "").slice(0, 8)}`;

// Words that mean the person is describing how the app behaves or looks.
const APP_BEHAVIOUR =
  /\b(bug|crash(?:es|ed|ing)?|broken|glitch(?:es|y)?|freez(?:e|es|ing)|frozen|stuck|slow|laggy?|lag|error|exception|(?:doesn'?t|does not|isn'?t|is not|won'?t|will not|not) (?:work|working|load|loading|open|opening|send|sending|show|showing|save|saving|scroll|respond)|can'?t (?:see|read|click|tap|find|send|scroll|open|log ?in|sign ?in)|button|screen|layout|theme|dark mode|mobile|scroll(?:ing)?|dropdown|menu|overlap(?:s|ping)?|cut off|too small|too big|blank|white page|ui|ux)\b/i;

export function looksLikeAppFeedback(message: string): boolean {
  return APP_BEHAVIOUR.test(message);
}

/** Bugs and UI/UX reports always become an issue. Ideas never do. Other feedback does when it reads like app behaviour. */
export function shouldOpenIssue(kind: FeedbackKind, message: string): boolean {
  if (kind === "bug" || kind === "ux") return true;
  if (kind === "idea") return false;
  return looksLikeAppFeedback(message);
}

const oneLine = (s: string): string => s.replace(/\s+/g, " ").trim();

/** First line of the message as a title: no @mentions, no line breaks, shortened. */
export function titleFrom(kind: FeedbackKind, message: string, max = 72): string {
  const first = oneLine(message.split(/\r?\n/).find((l) => l.trim()) ?? message).replace(/@/g, "");
  const clipped = first.length > max ? `${first.slice(0, max - 1).trimEnd()}…` : first;
  return `[${KIND_LABEL[kind]}] ${clipped}`;
}

/** Wraps text in a code fence long enough to hold anything inside it, so it cannot ping users or link to issues. */
export function fenced(text: string): string {
  const longest = Math.max(0, ...(text.match(/`+/g) ?? []).map((r) => r.length));
  const fence = "`".repeat(Math.max(3, longest + 1));
  return `${fence}text\n${text.trim()}\n${fence}`;
}

const cell = (v: string | undefined): string => (v ? oneLine(oneLine(v).replace(/[|`<>\\]/g, " ")).slice(0, 140) || "unknown" : "unknown");

function contextRows(c: FeedbackContext): [string, string][] {
  return [
    ["Page", cell(c.route)],
    ["Theme", c.style ? `${cell(c.theme)} (${cell(c.style)})` : cell(c.theme)],
    ["Viewport", cell(c.viewport)],
    ["App", cell(c.target)],
    ["Platform", cell(c.platform)],
    ["Browser", cell(c.userAgent)],
  ];
}

export interface IssueDraft {
  title: string;
  body: string;
  labels: string[];
}

/**
 * The issue is written so it is safe in a public repo: the person's words sit inside a code block,
 * and nothing that identifies them (name, email, account id) is included. The ref lets support find them.
 */
export function buildIssue(r: FeedbackReport): IssueDraft {
  const labels = r.kind === "bug" ? ["bug"] : r.kind === "ux" ? ["ux"] : ["needs-triage"];
  const rows = contextRows(r.context).map(([k, v]) => `| ${k} | ${v} |`).join("\n");
  const body = [
    `Reported from inside the app. Reference: \`${refFor(r.id)}\``,
    "",
    "### What they wrote",
    fenced(r.message),
    "",
    "### Where it happened",
    "| | |",
    "|---|---|",
    rows,
    "",
    "_Opened automatically from in-app feedback._",
  ].join("\n");
  return { title: titleFrom(r.kind, r.message), body, labels: [...labels, "from-app"] };
}

export interface SupportMail {
  subject: string;
  textBody: string;
}

/** The support inbox gets the full report. Replying to it goes to the reporter. */
export function buildSupportMail(r: FeedbackReport, reporter: string | undefined, issueNumber?: number): SupportMail {
  const lines = contextRows(r.context).map(([k, v]) => `${k}: ${v}`);
  return {
    subject: `[Mailroom ${KIND_LABEL[r.kind]}] ${titleFrom(r.kind, r.message).replace(/^\[[^\]]+\]\s*/, "")}`,
    textBody: [
      r.message.trim(),
      "",
      "—",
      `Reference: ${refFor(r.id)}`,
      `From: ${reporter ?? "unknown"}`,
      ...(issueNumber ? [`GitHub issue: #${issueNumber}`] : []),
      ...lines,
      "",
      "Reply to this message to answer the person who sent it.",
    ].join("\n"),
  };
}
