import type { Env } from "./index";
import { json } from "./util";

const BOOTSTRAP_URL = "https://data.iana.org/rdap/dns.json";
const RESULT_TTL_S = 60 * 60 * 24; // 1 day
const BOOTSTRAP_TTL_S = 60 * 60 * 24 * 7; // 1 week
const MAX_LOOKUPS = 4; // hostname, then stripped parents, until a registered domain answers
const TIMEOUT_MS = 6000;

type Bootstrap = { services: [string[], string[]][] };

interface RdapEntity {
  roles?: string[];
  vcardArray?: [string, unknown[][]];
}
interface RdapDomain {
  events?: { eventAction: string; eventDate: string }[];
  status?: string[];
  entities?: RdapEntity[];
  nameservers?: { ldhName?: string }[];
}

interface StoredResult {
  domain: string;
  registeredDomain: string | null;
  supported: boolean;
  registered: boolean | null;
  registrar: string | null;
  createdAt: string | null;
  expiresAt: string | null;
  updatedAt: string | null;
  status: string[];
  nameservers: string[];
  error?: string;
}

function normalizeDomain(input: unknown): string | null {
  if (typeof input !== "string") return null;
  let host = input.trim().toLowerCase().replace(/\.$/, "");
  if (!host || host.length > 253 || /[\s/@:?#\[\]]/.test(host)) return null;
  try {
    host = new URL(`http://${host}`).hostname; // converts IDNs to punycode
  } catch {
    return null;
  }
  if (!host.includes(".")) return null;
  if (/^\d+(\.\d+){3}$/.test(host)) return null; // IP address, not a domain
  return host;
}

async function getBootstrap(env: Env): Promise<Bootstrap | null> {
  const cached = await env.LOOKUP_CACHE.get<Bootstrap>("rdap:bootstrap:v1", "json");
  if (cached) return cached;
  try {
    const res = await fetch(BOOTSTRAP_URL, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) return null;
    const data = (await res.json()) as Bootstrap;
    await env.LOOKUP_CACHE.put("rdap:bootstrap:v1", JSON.stringify(data), {
      expirationTtl: BOOTSTRAP_TTL_S,
    });
    return data;
  } catch {
    return null;
  }
}

function rdapBaseFor(bootstrap: Bootstrap, tld: string): string | null {
  for (const [tlds, urls] of bootstrap.services) {
    if (tlds.includes(tld)) {
      const url = urls.find((u) => u.startsWith("https://")) ?? urls[0];
      if (!url) return null;
      return url.endsWith("/") ? url : `${url}/`;
    }
  }
  return null;
}

type RdapOutcome =
  | { kind: "found"; data: RdapDomain }
  | { kind: "not_found" }
  | { kind: "error"; message: string };

async function queryRdap(base: string, domain: string): Promise<RdapOutcome> {
  try {
    const res = await fetch(`${base}domain/${encodeURIComponent(domain)}`, {
      headers: { accept: "application/rdap+json, application/json" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (res.status === 404) return { kind: "not_found" };
    if (!res.ok) return { kind: "error", message: `rdap_http_${res.status}` };
    return { kind: "found", data: (await res.json()) as RdapDomain };
  } catch (err) {
    const name = err instanceof Error ? err.name : "unknown";
    return { kind: "error", message: name === "TimeoutError" ? "rdap_timeout" : "rdap_failed" };
  }
}

function eventDate(d: RdapDomain, action: string): string | null {
  return d.events?.find((e) => e.eventAction === action)?.eventDate ?? null;
}

function registrarName(d: RdapDomain): string | null {
  const entity = d.entities?.find((e) => e.roles?.includes("registrar"));
  const fn = entity?.vcardArray?.[1]?.find((p) => p[0] === "fn");
  return typeof fn?.[3] === "string" ? fn[3] : null;
}

async function lookup(host: string, env: Env): Promise<StoredResult> {
  const base: StoredResult = {
    domain: host,
    registeredDomain: null,
    supported: true,
    registered: null,
    registrar: null,
    createdAt: null,
    expiresAt: null,
    updatedAt: null,
    status: [],
    nameservers: [],
  };

  const bootstrap = await getBootstrap(env);
  if (!bootstrap) return { ...base, error: "bootstrap_unavailable" };

  const tld = host.split(".").pop() as string;
  const rdapBase = rdapBaseFor(bootstrap, tld);
  if (!rdapBase) return { ...base, supported: false };

  let candidate = host;
  for (let i = 0; i < MAX_LOOKUPS; i++) {
    const result = await queryRdap(rdapBase, candidate);

    if (result.kind === "found") {
      const d = result.data;
      return {
        ...base,
        registeredDomain: candidate,
        registered: true,
        registrar: registrarName(d),
        createdAt: eventDate(d, "registration"),
        expiresAt: eventDate(d, "expiration"),
        updatedAt: eventDate(d, "last changed"),
        status: d.status ?? [],
        nameservers: (d.nameservers ?? []).map((n) => n.ldhName ?? "").filter(Boolean),
      };
    }
    if (result.kind === "error") return { ...base, error: result.message };

    // Not found: strip the leftmost label (sub.example.com -> example.com) and retry.
    const labels = candidate.split(".");
    if (labels.length <= 2) break;
    candidate = labels.slice(1).join(".");
  }

  return { ...base, registered: false };
}

export async function handleWhois(body: unknown, env: Env): Promise<Response> {
  const host = normalizeDomain((body as { domain?: unknown } | null)?.domain);
  if (!host) return json({ error: "invalid_domain" }, 400);

  const key = `whois:v1:${host}`;
  const cached = await env.LOOKUP_CACHE.get<StoredResult>(key, "json");
  const result = cached ?? (await lookup(host, env));

  // Only cache clean answers, so transient RDAP failures get retried.
  if (!cached && !result.error) {
    await env.LOOKUP_CACHE.put(key, JSON.stringify(result), { expirationTtl: RESULT_TTL_S });
  }

  // Age is computed at response time so cached entries stay accurate.
  const created = result.createdAt ? Date.parse(result.createdAt) : NaN;
  const ageDays = Number.isNaN(created) ? null : Math.floor((Date.now() - created) / 86_400_000);

  return json({ ...result, ageDays, cached: Boolean(cached) });
}