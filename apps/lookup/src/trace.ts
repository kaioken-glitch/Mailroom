import { json } from "./util";

const MAX_HOPS = 10;
const HOP_TIMEOUT_MS = 5000;
const TOTAL_BUDGET_MS = 20000;
const MAX_URL_LENGTH = 2048;
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

type Outcome = "ok" | "max_hops" | "loop" | "timeout" | "error" | "blocked" | "bad_redirect";

interface Hop {
  url: string;
  status: number | null;
  location?: string;
  error?: string;
}

// Defence in depth: Workers can't reach private networks anyway, but we still
// refuse anything that isn't a plain public http(s) URL on a standard port.
function isAllowed(u: URL): boolean {
  if (u.protocol !== "http:" && u.protocol !== "https:") return false;
  if (u.username || u.password) return false;
  if (u.port && u.port !== "80" && u.port !== "443") return false;
  const h = u.hostname;
  if (h.includes(":")) return false; // IPv6 literal
  if (/^\d+(\.\d+){3}$/.test(h)) return false; // IPv4 literal (URL parser normalises odd forms)
  if (!h.includes(".")) return false;
  if (h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local") || h.endsWith(".internal")) {
    return false;
  }
  return true;
}

function parseTarget(input: unknown): URL | null {
  if (typeof input !== "string" || input.length > MAX_URL_LENGTH) return null;
  try {
    const u = new URL(input.trim());
    return isAllowed(u) ? u : null;
  } catch {
    return null;
  }
}

export async function handleTrace(body: unknown): Promise<Response> {
  const start = parseTarget((body as { url?: unknown } | null)?.url);
  if (!start) return json({ error: "invalid_url" }, 400);

  const hops: Hop[] = [];
  const seen = new Set<string>();
  const deadline = Date.now() + TOTAL_BUDGET_MS;

  let current = start;
  let finalUrl = start.href;
  let finalStatus: number | null = null;
  let outcome: Outcome = "ok";

  while (true) {
    if (hops.length >= MAX_HOPS) {
      outcome = "max_hops";
      break;
    }
    if (Date.now() > deadline) {
      outcome = "timeout";
      break;
    }
    if (seen.has(current.href)) {
      outcome = "loop";
      break;
    }
    seen.add(current.href);
    finalUrl = current.href;

    let res: Response;
    try {
      res = await fetch(current.href, {
        method: "GET",
        redirect: "manual",
        headers: {
          "user-agent": "Mozilla/5.0 (compatible; MailroomLinkCheck/1.0)",
          accept: "text/html,*/*;q=0.8",
        },
        signal: AbortSignal.timeout(HOP_TIMEOUT_MS),
      });
    } catch (err) {
      const timedOut = err instanceof Error && err.name === "TimeoutError";
      hops.push({ url: current.href, status: null, error: timedOut ? "timeout" : "fetch_failed" });
      outcome = timedOut ? "timeout" : "error";
      break;
    }

    // We only need headers; drop the body without downloading it.
    try {
      await res.body?.cancel();
    } catch {
      /* ignore */
    }

    const location = res.headers.get("location");
    if (REDIRECT_STATUSES.has(res.status) && location) {
      let next: URL;
      try {
        next = new URL(location, current);
      } catch {
        hops.push({ url: current.href, status: res.status, location });
        outcome = "bad_redirect";
        break;
      }
      hops.push({ url: current.href, status: res.status, location: next.href });
      if (!isAllowed(next)) {
        finalUrl = next.href;
        outcome = "blocked";
        break;
      }
      current = next;
      continue;
    }

    hops.push({ url: current.href, status: res.status });
    finalStatus = res.status;
    break;
  }

  let finalDomain: string | null = null;
  try {
    finalDomain = new URL(finalUrl).hostname;
  } catch {
    /* leave null */
  }

  const domains = [...new Set(hops.map((h) => new URL(h.url).hostname).concat(finalDomain ?? []))];

  return json({
    startUrl: start.href,
    finalUrl,
    finalDomain,
    finalStatus,
    outcome,
    hopCount: hops.length,
    hops,
    domains,
    changedDomain: finalDomain !== null && finalDomain !== start.hostname,
  });
}