import { handleWhois } from "./whois";
import { handleTrace } from "./trace";
import { json } from "./util";

export interface Env {
  LOOKUP_CACHE: KVNamespace;
  LOOKUP_SECRET: string;
}

// Compare SHA-256 digests so the check is constant-time and length-safe.
async function authorized(request: Request, secret: string | undefined): Promise<boolean> {
  if (!secret) return false; // fail closed if the secret was never set
  const match = /^Bearer (.+)$/.exec(request.headers.get("authorization") ?? "");
  if (!match) return false;
  const enc = new TextEncoder();
  const [a, b] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(match[1])),
    crypto.subtle.digest("SHA-256", enc.encode(secret)),
  ]);
  return crypto.subtle.timingSafeEqual(a, b);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url);

    if (pathname === "/health") return json({ ok: true });

    if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
    if (!(await authorized(request, env.LOOKUP_SECRET))) return json({ error: "unauthorized" }, 401);

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return json({ error: "invalid_json" }, 400);
    }

    try {
      if (pathname === "/whois") return await handleWhois(body, env);
      if (pathname === "/trace") return await handleTrace(body);
    } catch (err) {
      console.error("lookup failed", err);
      return json({ error: "internal_error" }, 500);
    }

    return json({ error: "not_found" }, 404);
  },
} satisfies ExportedHandler<Env>;