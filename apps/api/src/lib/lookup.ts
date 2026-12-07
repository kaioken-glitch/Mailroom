// Client for the mailroom-lookup Cloudflare Worker (whois + redirect trace).
// Needs LOOKUP_URL and LOOKUP_SECRET in the api environment.
//
// Every function returns null on any failure (missing config, timeout, non-2xx)
// so a slow or unavailable Worker can never break inbound processing.
// Call these after the message is stored (fire-and-forget or from a follow-up
// step), not inline in the webhook response path.

import { env } from "../config/env";

export interface WhoisResult {
  domain: string;
  registeredDomain: string | null;
  supported: boolean;
  registered: boolean | null;
  registrar: string | null;
  createdAt: string | null;
  expiresAt: string | null;
  updatedAt: string | null;
  ageDays: number | null;
  status: string[];
  nameservers: string[];
  cached: boolean;
  error?: string;
}

export interface TraceHop {
  url: string;
  status: number | null;
  location?: string;
  error?: string;
}

export interface TraceResult {
  startUrl: string;
  finalUrl: string;
  finalDomain: string | null;
  finalStatus: number | null;
  outcome: "ok" | "max_hops" | "loop" | "timeout" | "error" | "blocked" | "bad_redirect";
  hopCount: number;
  hops: TraceHop[];
  domains: string[];
  changedDomain: boolean;
}

export interface LinkCheck {
  trace: TraceResult;
  startWhois: WhoisResult | null;
  finalWhois: WhoisResult | null;
}

async function call<T>(path: string, payload: unknown, timeoutMs: number): Promise<T | null> {
  const base = env.LOOKUP_URL;
  const secret = env.LOOKUP_SECRET;
  if (!base || !secret) return null;

  try {
    const res = await fetch(new URL(path, base), {
      method: "POST",
      headers: {
        authorization: `Bearer ${secret}`,
        "content-type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) {
      console.warn(`lookup ${path} returned ${res.status}`);
      return null;
    }
    return (await res.json()) as T;
  } catch (err) {
    console.warn(`lookup ${path} failed`, err instanceof Error ? err.message : err);
    return null;
  }
}

export function whoisDomain(domain: string): Promise<WhoisResult | null> {
  return call<WhoisResult>("/whois", { domain }, 15_000);
}

export function traceUrl(url: string): Promise<TraceResult | null> {
  // The Worker's own budget is 20s, so give it slightly longer here.
  return call<TraceResult>("/trace", { url }, 25_000);
}

// Trace a link, then whois the domain it started on and the one it ended on.
export async function checkLink(url: string): Promise<LinkCheck | null> {
  const trace = await traceUrl(url);
  if (!trace) return null;

  const startHost = new URL(trace.startUrl).hostname;
  const [startWhois, finalWhois] = await Promise.all([
    whoisDomain(startHost),
    trace.finalDomain && trace.finalDomain !== startHost
      ? whoisDomain(trace.finalDomain)
      : Promise.resolve(null),
  ]);

  return { trace, startWhois, finalWhois: finalWhois ?? startWhois };
}