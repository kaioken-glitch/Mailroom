// Posts a fixture to the local inbound webhook, as Postmark would.
//   npx tsx scripts/send-test-email.ts promo [username]
// Needs INBOUND_WEBHOOK_USER / INBOUND_WEBHOOK_PASS in .env and the API running.
import "dotenv/config";
import { readFileSync } from "node:fs";

const [name = "support-reply", username] = process.argv.slice(2);
const domain = process.env.APP_EMAIL_DOMAIN ?? "in.yourdomain.com";
const body = JSON.parse(readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), "utf8")) as {
  MessageID: string;
  OriginalRecipient: string;
  ToFull: { Email: string }[];
  Headers: { Name: string; Value: string }[];
};
if (username) {
  const addr = `${username}@${domain}`;
  body.OriginalRecipient = addr;
  body.ToFull = [{ Email: addr }];
}
const stamp = Date.now();
body.MessageID = `${body.MessageID}-${stamp}`; // fresh id, so it isn't deduplicated
// Fresh Message-ID header too, in case the messages table has its own unique rule on it.
for (const h of body.Headers) if (h.Name.toLowerCase() === "message-id") h.Value = h.Value.replace("@", `-${stamp}@`);

const auth = Buffer.from(`${process.env.INBOUND_WEBHOOK_USER}:${process.env.INBOUND_WEBHOOK_PASS}`).toString("base64");
const res = await fetch(`http://localhost:${process.env.PORT ?? 3000}/webhooks/postmark/inbound`, {
  method: "POST",
  headers: { "content-type": "application/json", authorization: `Basic ${auth}` },
  body: JSON.stringify(body),
});
console.log(res.status, await res.text());
