// Sends the feedback request to a list of people through a Postmark broadcast stream.
// Postmark adds the unsubscribe link and skips people who have unsubscribed.
// Run from the api folder:
//   node scripts/send-feedback-request.mjs recipients.csv          (preview only)
//   node scripts/send-feedback-request.mjs recipients.csv --send
// recipients.csv has one "email,name" per line, with no header row.
// Needs POSTMARK_SERVER_TOKEN and FEEDBACK_FROM in .env.
// FEEDBACK_STREAM is the broadcast stream ID (default: broadcast).
import "dotenv/config";
import { readFile } from "node:fs/promises";
import { ServerClient } from "postmark";

// Add --update to send the product update instead of the feedback request.
const EMAIL = process.argv.includes("--update")
  ? { file: "product-update", subject: "What's new in Mailroom" }
  : { file: "feedback-request", subject: "How is Mailroom working for you?" };
const SUBJECT = EMAIL.subject;

// Fill these in. A link left blank is left out of the email.
const LINKS = {
  appUrl: "https://mailroom.com.de",
  instagramUrl: "",
  xUrl: "",
  linkedinUrl: "",
  githubUrl: "",
  privacyUrl: "",
};
const COMPANY_ADDRESS = ""; // may stay blank for one-off messages

const args = process.argv.slice(2);
const send = args.includes("--send");
const [file] = args.filter((a) => !a.startsWith("--"));
if (!file) throw new Error("Usage: node scripts/send-feedback-request.mjs <recipients.csv> [--send]");

const seen = new Set();
const recipients = [];
for (const line of (await readFile(file, "utf8")).replace(/^\uFEFF/, "").split(/\r?\n/)) {
  if (!line.trim()) continue;
  const comma = line.indexOf(",");
  const to = line.slice(0, comma).trim();
  const name = line.slice(comma + 1).trim();
  if (comma < 0 || !/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(to) || !name) throw new Error(`Bad line: ${line}`);
  if (seen.has(to.toLowerCase())) continue;
  seen.add(to.toLowerCase());
  recipients.push({ to, name });
}
if (!recipients.length) throw new Error("No recipients in the file");

const escapeHtml = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const read = (name) => readFile(new URL(`../emails/${name}`, import.meta.url), "utf8");
// Drop each line that holds a blank link, and the "Follow Mailroom" block if no social link is left.
const blank = Object.keys(LINKS).filter((key) => !LINKS[key]);
const strip = (template) =>
  template
    .split(/\r?\n/)
    .filter((line) => !blank.some((key) => line.includes(`{{${key}}}`)))
    .join("\n")
    .replace(/<p[^>]*>\s*Follow Mailroom:\s*<\/p>/, "");
const htmlTemplate = strip(await read(`${EMAIL.file}.html`));
const textTemplate = strip(await read(`${EMAIL.file}.txt`));

function render(template, values, escape = (s) => s) {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    const value = values[key];
    if (value === undefined || (value === "" && key !== "companyAddress")) {
      throw new Error(`No value for {{${key}}}`);
    }
    return escape(value);
  });
}

const { POSTMARK_SERVER_TOKEN, FEEDBACK_FROM, FEEDBACK_STREAM = "broadcast" } = process.env;

// Render everything first, so a missing value stops the run before anything is sent.
const messages = recipients.map(({ to, name }) => {
  const values = { ...LINKS, companyAddress: COMPANY_ADDRESS, name };
  return {
    From: FEEDBACK_FROM,
    To: to,
    Subject: SUBJECT,
    HtmlBody: render(htmlTemplate, values, escapeHtml),
    TextBody: render(textTemplate, values),
    MessageStream: FEEDBACK_STREAM,
  };
});

if (!send) {
  console.log(`${messages.length} recipient(s) on stream "${FEEDBACK_STREAM}"`);
  console.log(`\nFirst message, to ${messages[0].To}:\nSubject: ${SUBJECT}\n\n${messages[0].TextBody}`);
  console.log("\nPreview only. Add --send to send.");
} else {
  if (!POSTMARK_SERVER_TOKEN || !FEEDBACK_FROM) throw new Error("Set POSTMARK_SERVER_TOKEN and FEEDBACK_FROM in .env");
  const client = new ServerClient(POSTMARK_SERVER_TOKEN);
  // Postmark accepts up to 500 messages per batch call.
  for (let i = 0; i < messages.length; i += 500) {
    const results = await client.sendEmailBatch(messages.slice(i, i + 500));
    results.forEach((r, j) => {
      console.log(`${messages[i + j].To}: ${r.ErrorCode ? `NOT SENT, ${r.Message}` : "sent"}`);
    });
  }
}