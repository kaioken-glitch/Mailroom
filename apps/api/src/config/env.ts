import "dotenv/config";
import { z } from "zod";

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().default(3000),
  WEB_ORIGIN: z.string().url().default("http://localhost:5173"),
  SUPABASE_URL: z.string().url().optional(),
  SUPABASE_SECRET_KEY: z.string().optional(),
  POSTMARK_SERVER_TOKEN: z.string().optional(),
  POSTMARK_MESSAGE_STREAM: z.string().default("outbound"),
  MAIL_DRY_RUN: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  APP_EMAIL_DOMAIN: z.string().default("in.yourdomain.com"),
  INBOUND_WEBHOOK_USER: z.string().optional(),
  INBOUND_WEBHOOK_PASS: z.string().optional(),
  // Lookup Worker (whois + redirect trace). Link checks run only when both are set.
  LOOKUP_URL: z.string().url().optional(),
  LOOKUP_SECRET: z.string().optional(),
  // Heartbeats feed the public status page. Off outside production so local runs don't pollute it.
  STATUS_HEARTBEAT: z.enum(["true", "false"]).optional().transform((v) => (v === undefined ? undefined : v === "true")),
});

const raw = Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== ""));
const parsed = schema.safeParse(raw);
if (!parsed.success) {
  console.error("Invalid environment:", parsed.error.issues);
  process.exit(1);
}

if (parsed.data.NODE_ENV === "production" && parsed.data.MAIL_DRY_RUN) {
  console.error("MAIL_DRY_RUN must not be enabled in production");
  process.exit(1);
}

const pass = parsed.data.INBOUND_WEBHOOK_PASS;
if (parsed.data.NODE_ENV === "production" && pass !== undefined && pass.length < 24) {
  console.error("INBOUND_WEBHOOK_PASS must be at least 24 characters in production");
  process.exit(1);
}

const lookupSecret = parsed.data.LOOKUP_SECRET;
if (parsed.data.NODE_ENV === "production" && lookupSecret !== undefined && lookupSecret.length < 24) {
  console.error("LOOKUP_SECRET must be at least 24 characters in production");
  process.exit(1);
}
if (Boolean(parsed.data.LOOKUP_URL) !== Boolean(lookupSecret)) {
  console.warn("LOOKUP_URL and LOOKUP_SECRET must both be set for link checks; link checks are disabled");
}

export const env = {
  ...parsed.data,
  STATUS_HEARTBEAT: parsed.data.STATUS_HEARTBEAT ?? parsed.data.NODE_ENV === "production",
};