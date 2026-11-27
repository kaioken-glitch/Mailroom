import "dotenv/config";
import { z } from "zod";

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().default(3000),
  WEB_ORIGIN: z.string().url().default("http://localhost:5173"),
  SUPABASE_URL: z.string().url().optional(),
  SUPABASE_SECRET_KEY: z.string().optional(),
  POSTMARK_SERVER_TOKEN: z.string().optional(),
  APP_EMAIL_DOMAIN: z.string().default("in.yourdomain.com"),
  INBOUND_WEBHOOK_USER: z.string().optional(),
  INBOUND_WEBHOOK_PASS: z.string().optional(),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error("Invalid environment:", parsed.error.issues);
  process.exit(1);
}

export const env = parsed.data;