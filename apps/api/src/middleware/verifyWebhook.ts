import { createHash, timingSafeEqual } from "node:crypto";
import type { RequestHandler } from "express";

const digest = (s: string) => createHash("sha256").update(s).digest();
const same = (a: string, b: string) => timingSafeEqual(digest(a), digest(b));

/**
 * HTTP Basic auth for the Postmark inbound webhook. Configure the webhook URL in
 * Postmark as https://USER:PASS@your-api-host/webhooks/postmark/inbound.
 * Runs before the body is parsed, so an unauthenticated caller can't make us read 30 MB.
 */
export function verifyWebhook(creds: { user: string; pass: string }): RequestHandler {
  return (req, res, next) => {
    const header = req.header("authorization") ?? "";
    if (header.startsWith("Basic ")) {
      const decoded = Buffer.from(header.slice(6), "base64").toString("utf8");
      const i = decoded.indexOf(":");
      if (i !== -1) {
        // Evaluate both so timing doesn't reveal which half was wrong.
        const userOk = same(decoded.slice(0, i), creds.user);
        const passOk = same(decoded.slice(i + 1), creds.pass);
        if (userOk && passOk) {
          next();
          return;
        }
      }
    }
    res.set("WWW-Authenticate", 'Basic realm="inbound"').status(401).json({ error: "Unauthorized" });
  };
}
