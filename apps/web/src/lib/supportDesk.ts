import type { ReplyTemplate } from "./replies";

/**
 * Mailroom handles (the part before @in.mailroom.com.de) that belong to the support team.
 * Override at build time with VITE_SUPPORT_HANDLES="support,help,bugs".
 * This only changes what the app shows. Anything that must stay private is still enforced by the API.
 */
const configured = (import.meta.env.VITE_SUPPORT_HANDLES as string | undefined)
  ?.split(",")
  .map((h) => h.trim().toLowerCase())
  .filter(Boolean);

export const SUPPORT_HANDLES: string[] = configured?.length ? configured : ["support", "help", "bugs", "feedback"];

export const isSupportHandle = (username: string | null | undefined): boolean =>
  !!username && SUPPORT_HANDLES.includes(username.trim().toLowerCase());

export type SupportGroup = "bug" | "update" | "feedback" | "resolved";

export const SUPPORT_GROUPS: { id: SupportGroup; label: string }[] = [
  { id: "bug", label: "Bugs" },
  { id: "update", label: "Updates" },
  { id: "feedback", label: "Feedback" },
  { id: "resolved", label: "Resolved" },
];

export type SupportTemplate = ReplyTemplate & { group: SupportGroup };

const sign = "\n\nThe Mailroom team";
const hi = "Hi {{company|there}},\n\n";

/** Replies from the support team to the people who wrote in. `when: {}` means they always show as suggestions. */
export const supportTemplates: SupportTemplate[] = [
  {
    id: "sd-bug-got-it", group: "bug", when: {}, label: "Got your bug report",
    body: hi + "Thanks for reporting this. A person has read it and we're looking into {{subject|what you described}}. We'll write again as soon as we know more." + sign,
  },
  {
    id: "sd-bug-details", group: "bug", when: {}, label: "Need more details",
    body: hi + "Thanks for flagging this. To track it down, could you tell us:\n\n1. What you did just before it happened\n2. What you expected, and what happened instead\n3. Whether you're on the website or the desktop app, and which device\n\nA screenshot helps if you can send one." + sign,
  },
  {
    id: "sd-bug-fixed", group: "bug", when: {}, label: "Fix is live",
    body: hi + "Good news: we've released a fix for {{subject|the problem you reported}}. Please refresh the page, or restart the desktop app, and try again. If it still happens, reply here and we'll keep digging." + sign,
  },
  {
    id: "sd-update-working", group: "update", when: {}, label: "Still working on it",
    body: hi + "A quick update on {{subject|your report}}: we're still working on it and haven't forgotten you. We'll write as soon as there is something to share." + sign,
  },
  {
    id: "sd-update-known", group: "update", when: {}, label: "Known issue, workaround",
    body: hi + "This is a known issue and we're working on a permanent fix. In the meantime, you can work around it like this:\n\n{{details}}\n\nWe'll let you know when it's fixed." + sign,
  },
  {
    id: "sd-update-shipped", group: "update", when: {}, label: "Shipped in an update",
    body: hi + "{{subject|What you asked for}} is now part of Mailroom. It may take a refresh, or a restart of the desktop app, to appear. Tell us how it works for you." + sign,
  },
  {
    id: "sd-feedback-thanks", group: "feedback", when: {}, label: "Thanks for the feedback",
    body: hi + "Thank you for taking the time to write this. We read every message and it genuinely shapes what we work on." + sign,
  },
  {
    id: "sd-feedback-noted", group: "feedback", when: {}, label: "Added to our list",
    body: hi + "Thanks for the suggestion. We've added {{subject|it}} to our list of ideas. We can't promise when, but we'll tell you if it ships." + sign,
  },
  {
    id: "sd-feedback-no", group: "feedback", when: {}, label: "Not planned right now",
    body: hi + "Thank you for the idea. It isn't something we plan to build right now, and we'd rather tell you that plainly than leave you waiting. If that changes, we'll write to you." + sign,
  },
  {
    id: "sd-resolved-done", group: "resolved", when: {}, label: "Marked resolved",
    body: hi + "We've resolved {{subject|your report}}. If it comes back, or something still looks off, just reply to this message and we'll reopen it." + sign,
  },
  {
    id: "sd-resolved-check", group: "resolved", when: {}, label: "Is it fixed for you?",
    body: hi + "We believe {{subject|the problem}} is fixed now. Could you check on your side and let us know if it works?" + sign,
  },
  {
    id: "sd-resolved-close", group: "resolved", when: {}, label: "Closing, no reply yet",
    body: hi + "We haven't heard back about {{subject|this}}, so we're going to close it for now. If you still need help, reply here and we'll pick it up again." + sign,
  },
];
