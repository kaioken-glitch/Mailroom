// Posts a fixture to the local inbound webhook, as Postmark would.
//   npm run test-email -- promo [username or full address]
//   npm run test-email -- eight-companies alex
// Needs INBOUND_WEBHOOK_USER / INBOUND_WEBHOOK_PASS in .env and the API running.
import "dotenv/config";
import { readFileSync } from "node:fs";

const [name = "support-reply", recipient] = process.argv.slice(2);
const domain = process.env.APP_EMAIL_DOMAIN ?? "in.yourdomain.com";
type Fixture = {
  MessageID: string;
  FromFull: { Email: string };
  OriginalRecipient: string;
  ToFull: { Email: string }[];
  Headers: { Name: string; Value: string }[];
};

const parsed = JSON.parse(readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), "utf8")) as Fixture | Fixture[];
const fixtures = Array.isArray(parsed) ? parsed : [parsed];
const auth = Buffer.from(`${process.env.INBOUND_WEBHOOK_USER}:${process.env.INBOUND_WEBHOOK_PASS}`).toString("base64");

for (const [index, fixture] of fixtures.entries()) {
  const body = structuredClone(fixture);

  if (recipient) {
    const addr = recipient.includes("@") ? recipient : `${recipient}@${domain}`;
    body.OriginalRecipient = addr;
    body.ToFull = [{ Email: addr }];
  }

  const stamp = `${Date.now()}-${index}`;
  body.MessageID = `${body.MessageID}-${stamp}`; // fresh id, so it isn't deduplicated
  // Fresh Message-ID header too, in case the messages table has its own unique rule on it.
  for (const h of body.Headers) {
    if (h.Name.toLowerCase() === "message-id") h.Value = h.Value.replace("@", `-${stamp}@`);
  }

  // Postmark adds a Received-SPF header before the original message's own headers.
  // It has to come first, or the API ignores it and marks the sender unverified.
  body.Headers.unshift({
    Name: "Received-SPF",
    Value: `pass (test fixture) envelope-from=${body.FromFull.Email}`,
  });

  const res = await fetch(`http://localhost:${process.env.PORT ?? 3000}/webhooks/postmark/inbound`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Basic ${auth}` },
    body: JSON.stringify(body),
  });

  console.log(`${body.FromFull.Email}: ${res.status} ${await res.text()}`);
}