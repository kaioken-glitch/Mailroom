import { logger } from "../../lib/logger";
import { checkLink, type LinkCheck, type WhoisResult } from "../../lib/lookup";

// Place this file next to processInbound.ts (the imports assume src/modules/<name>/).

const MAX_LINKS = 5;

export interface LinkCheckJob {
  userId: string;
  threadId: string;
  messageId: string;
  urls: string[];
}

export interface LinkCheckRow {
  messageId: string;
  threadId: string;
  userId: string;
  url: string;
  finalUrl: string;
  finalDomain: string | null;
  outcome: string;
  hopCount: number;
  changedDomain: boolean;
  startCreatedAt: string | null;
  finalCreatedAt: string | null;
  finalRegistrar: string | null;
  detail: unknown;
}

export interface LinkCheckDeps {
  /** Upserts rows into public.link_checks on (message_id, url). */
  save: (rows: LinkCheckRow[]) => Promise<void>;
}

/** Pulls up to `max` distinct http(s) links out of a plain-text mail body. */
export function extractLinks(text: string, max = MAX_LINKS): string[] {
  const found = text.match(/https?:\/\/[^\s<>"')\]]+/gi) ?? [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of found) {
    const cleaned = raw.replace(/[.,;:!?]+$/, "");
    let href: string;
    try {
      href = new URL(cleaned).href;
    } catch {
      continue;
    }
    if (seen.has(href)) continue;
    seen.add(href);
    out.push(href);
    if (out.length >= max) break;
  }
  return out;
}

/**
 * Links for a parsed mail. HTML href targets come first because a button's real destination can differ from
 * its visible text; plain-text links follow. Capped and de-duplicated by extractLinks.
 */
export function extractMailLinks(mail: { bodyText: string; bodyHtml: string | null }, max = MAX_LINKS): string[] {
  const hrefs = mail.bodyHtml
    ? [...mail.bodyHtml.matchAll(/href\s*=\s*["']\s*(https?:\/\/[^"'\s]+)/gi)].map((m) =>
        (m[1] ?? "").replace(/&amp;/gi, "&"),
      )
    : [];
  return extractLinks([...hrefs, mail.bodyText].join("\n"), max);
}

// Age and cache flags go stale or mean nothing once stored, so they are dropped.
function slim(w: WhoisResult | null) {
  if (!w) return null;
  const { ageDays, cached, ...rest } = w;
  return rest;
}

function toRow(job: LinkCheckJob, url: string, check: LinkCheck): LinkCheckRow {
  const { trace, startWhois, finalWhois } = check;
  return {
    messageId: job.messageId,
    threadId: job.threadId,
    userId: job.userId,
    url,
    finalUrl: trace.finalUrl,
    finalDomain: trace.finalDomain,
    outcome: trace.outcome,
    hopCount: trace.hopCount,
    changedDomain: trace.changedDomain,
    startCreatedAt: startWhois?.createdAt ?? null,
    finalCreatedAt: finalWhois?.createdAt ?? null,
    finalRegistrar: finalWhois?.registrar ?? null,
    detail: { hops: trace.hops, domains: trace.domains, startWhois: slim(startWhois), finalWhois: slim(finalWhois) },
  };
}

/** Column names as they appear in public.link_checks. */
export function rowToDb(row: LinkCheckRow) {
  return {
    message_id: row.messageId,
    thread_id: row.threadId,
    user_id: row.userId,
    url: row.url,
    final_url: row.finalUrl,
    final_domain: row.finalDomain,
    outcome: row.outcome,
    hop_count: row.hopCount,
    changed_domain: row.changedDomain,
    start_created_at: row.startCreatedAt,
    final_created_at: row.finalCreatedAt,
    final_registrar: row.finalRegistrar,
    detail: row.detail,
  };
}

/** Checks each link through the lookup Worker and saves what came back. Logs ids and counts only, never URLs. */
export async function runLinkChecks(deps: LinkCheckDeps, job: LinkCheckJob): Promise<void> {
  if (job.urls.length === 0) return;

  const results = await Promise.all(
    job.urls.map(async (url) => {
      const check = await checkLink(url);
      return check ? toRow(job, url, check) : null;
    }),
  );
  const rows = results.filter((r): r is LinkCheckRow => r !== null);
  if (rows.length === 0) return;

  await deps.save(rows);
  logger.info(
    { userId: job.userId, threadId: job.threadId, messageId: job.messageId, checked: rows.length },
    "link checks stored",
  );
}