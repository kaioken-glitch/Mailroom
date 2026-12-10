export type Status = "open" | "update" | "resolved";
export type Kind = "orders" | "billing" | "account";
export interface Msg {
  id: string;
  from: "company" | "you";
  text: string;
  html?: string;
  at: string;
  forwarded?: boolean;
  unverified?: boolean;
}
export interface Ticket {
  id: string;
  company: string;
  subject: string;
  category: "support" | "updates" | "security" | "promo";
  kind?: Kind;
  status: Status;
  awaiting: "you" | "company" | null;
  preview: string;
  at: string;
  /** True when the server could not verify the sender. Undefined for older mail. */
  unverified?: boolean;
  /** false when the server says nobody can answer this sender (a no-reply address). */
  canReply?: boolean;
  replyBlockedReason?: "no_reply" | "own_domain" | "invalid";
}
export const USER = { name: "Alex", appEmail: "alex94@yourdomain.com", personalEmail: "alex@gmail.com" };
export const PROMO_COUNT = 14;

export type Uses = "support-updates" | "support" | "newsletters";
export type NotifyMode = "default" | "on" | "muted";
export type Retention = "default" | "keep" | "delete7" | "delete30";

export interface Company {
  id: string;
  name: string;
  domain: string;
  uses: Uses;
  notify: NotifyMode;
  retention: Retention;
  usePersonal: boolean;
}

export const companies: Company[] = [
  { id: "c1", name: "Jumia", domain: "jumia.co.ke", uses: "support-updates", notify: "default", retention: "default", usePersonal: false },
  { id: "c2", name: "KPLC", domain: "kplc.co.ke", uses: "support-updates", notify: "default", retention: "default", usePersonal: false },
  { id: "c3", name: "Safaricom", domain: "safaricom.co.ke", uses: "support-updates", notify: "default", retention: "default", usePersonal: false },
  { id: "c4", name: "Equity", domain: "equitybank.co.ke", uses: "support", notify: "default", retention: "default", usePersonal: false },
  { id: "c5", name: "Naivas", domain: "naivas.co.ke", uses: "newsletters", notify: "muted", retention: "delete7", usePersonal: false },
];

export const tickets: Ticket[] = [
  { id: "t1", company: "Jumia", subject: "Refund #4821", category: "support", status: "open", awaiting: "you", preview: "Please confirm your M-Pesa number so we can send the refund.", at: "2m ago" },
  { id: "t2", company: "KPLC", subject: "Meter issue", category: "support", status: "open", awaiting: "you", preview: "Can you send a photo of the meter display?", at: "3d ago" },
  { id: "t3", company: "Safaricom", subject: "Plan change", category: "support", status: "open", awaiting: "company", preview: "Any update on this?", at: "1d ago" },
  { id: "t4", company: "Equity", subject: "Card dispute", category: "support", status: "open", awaiting: "company", preview: "Thanks, please keep me posted.", at: "4d ago" },
  { id: "t5", company: "Jumia", subject: "Wrong item received", category: "support", status: "resolved", awaiting: null, preview: "A replacement has been shipped. Marking this resolved.", at: "Oct 12" },
  { id: "t6", company: "Jumia", subject: "Order shipped", category: "updates", status: "update", awaiting: null, preview: "Your order is on its way. Delivery: Friday.", at: "Today" },
  { id: "t7", company: "Safaricom", subject: "Plan renewed", category: "updates", status: "update", awaiting: null, preview: "Your monthly plan renewed successfully.", at: "Yesterday" },
  { id: "t8", company: "KPLC", subject: "Token purchase confirmed", category: "updates", kind: "billing", status: "update", awaiting: null, preview: "Your token purchase of KES 500 was successful.", at: "Nov 22" },
];

export const messages: Record<string, Msg[]> = {
  t1: [
    { id: "m1", from: "you", text: "The blender arrived cracked. I would like a refund.", at: "Nov 24" },
    { id: "m2", from: "company", text: "Sorry about that. We have opened refund #4821.", at: "Nov 25" },
    { id: "m3", from: "company", text: "Password reset email", at: "Nov 26", forwarded: true },
    { id: "m4", from: "company", text: "Please confirm your M-Pesa number so we can send the refund.", at: "2m ago" },
  ],
  t2: [
    { id: "m1", from: "you", text: "My prepaid meter rejects every token.", at: "Nov 20" },
    { id: "m2", from: "company", text: "Can you send a photo of the meter display?", at: "3d ago" },
  ],
  t3: [
    { id: "m1", from: "you", text: "Please move me to the monthly data plan.", at: "Nov 24" },
    { id: "m2", from: "company", text: "Request received, we will confirm within 48 hours.", at: "Nov 24" },
    { id: "m3", from: "you", text: "Any update on this?", at: "1d ago" },
  ],
};

export const ageDays: Record<string, number> = { t1: 0, t2: 3, t3: 1, t4: 4, t5: 46 };