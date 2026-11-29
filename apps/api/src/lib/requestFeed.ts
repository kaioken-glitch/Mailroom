import { createHmac, randomBytes } from "node:crypto";
import type { RequestHandler } from "express";

/**
 * A small in-memory log of recent requests for the status page terminal.
 *
 * Privacy: nothing identifying is kept. Ids and query strings are masked, the
 * caller's IP is never stored (only a 4-character tag derived from it with a
 * salt that changes on every boot), and the log lives in memory only, so it is
 * gone on restart.
 */

export type FeedTag = "ok" | "reject" | "miss" | "denied" | "limited" | "probe" | "error";

export interface FeedEntry {
  at: number;
  method: string;
  path: string;
  status: number;
  ms: number;
  who: string;
  tag: FeedTag;
}

const MAX_ENTRIES = 50;
const MASK = "████";
const entries: FeedEntry[] = [];

const salt = randomBytes(16);
const visitorTag = (ip: string) => createHmac("sha256", salt).update(ip).digest("hex").slice(0, 4);

// The status page refreshes itself and uptime monitors hit /health, so both would drown out real traffic.
const QUIET_PATHS = new Set(["/", "/health"]);

// Paths that scanners and bots go looking for.
const PROBE = /(^|\/)(\.(?!well-known)[a-z]|wp-|xmlrpc|phpmyadmin|pma|cgi-bin|actuator|admin|vendor|backup|boaform)|\.(php|asp|aspx|jsp|sql|bak|zip|env)$/i;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const looksLikeId = (segment: string) =>
  UUID.test(segment) || /^\d+$/.test(segment) || /^[0-9a-f]{12,}$/i.test(segment) || segment.length > 24;

/** Masks ids and the query string, strips odd characters and shortens long paths. */
export function redactPath(originalUrl: string): string {
  const queryAt = originalUrl.indexOf("?");
  const rawPath = queryAt === -1 ? originalUrl : originalUrl.slice(0, queryAt);
  const printable = rawPath.replace(/[^\x20-\x7e]/g, "?");
  const path = printable
    .split("/")
    .map((segment) => (looksLikeId(segment) ? MASK : segment))
    .join("/");
  const shown = `${path || "/"}${queryAt === -1 ? "" : `?${MASK}`}`;
  return shown.length > 60 ? `${shown.slice(0, 59)}…` : shown;
}

function classify(status: number, path: string): FeedTag {
  if (status === 429) return "limited";
  if (status === 401 || status === 403) return "denied";
  if (status >= 500) return "error";
  if (status === 404) return PROBE.test(path) ? "probe" : "miss";
  if (status >= 400) return "reject";
  return "ok";
}

export const requestFeed: RequestHandler = (req, res, next) => {
  const started = process.hrtime.bigint();
  res.on("finish", () => {
    const queryAt = req.originalUrl.indexOf("?");
    const barePath = queryAt === -1 ? req.originalUrl : req.originalUrl.slice(0, queryAt);
    // CORS preflights are browser noise: every API call would show up twice.
    if (req.method === "OPTIONS" || QUIET_PATHS.has(barePath)) return;
    // The admin page polls its own endpoints. Hide the successful polls, but keep denied attempts.
    if (barePath.startsWith("/api/admin/") && res.statusCode < 400) return;

    entries.push({
      at: Date.now(),
      method: req.method.replace(/[^A-Z]/g, "").slice(0, 7) || "???",
      path: redactPath(req.originalUrl),
      status: res.statusCode,
      ms: Math.round(Number(process.hrtime.bigint() - started) / 1e6),
      who: visitorTag(req.ip ?? "unknown"),
      tag: classify(res.statusCode, barePath),
    });
    if (entries.length > MAX_ENTRIES) entries.shift();
  });
  next();
};

/** Most recent requests, oldest first. */
export const recentTraffic = (limit: number): FeedEntry[] => entries.slice(-limit);

export const clearTraffic = () => {
  entries.length = 0;
};