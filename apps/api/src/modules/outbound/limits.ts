/**
 * Abuse limits for sending. Mailroom addresses are free, so a new account must not be able to send
 * a flood of mail. The numbers are deliberately small for the first week and grow with the account's age.
 */

export type SendKind = "reply" | "compose";

const DAY_MS = 86_400_000;
export const WINDOW_MS = DAY_MS;
export const ESTABLISHED_AFTER_MS = 7 * DAY_MS;

/** Cc + Bcc recipients allowed on one message (the "to" address is on top of this). */
export const MAX_COPIES = 5;

const CAPS: Record<SendKind, { fresh: number; established: number }> = {
  reply: { fresh: 30, established: 100 },
  compose: { fresh: 5, established: 25 },
};

/** Messages of this kind allowed per rolling day. An account whose age is unknown counts as new. */
export function dailyCap(kind: SendKind, accountAgeMs: number | undefined): number {
  const established = accountAgeMs !== undefined && accountAgeMs >= ESTABLISHED_AFTER_MS;
  return established ? CAPS[kind].established : CAPS[kind].fresh;
}

export function accountAge(createdAt: string | undefined, now = Date.now()): number | undefined {
  if (!createdAt) return undefined;
  const t = Date.parse(createdAt);
  return Number.isNaN(t) ? undefined : Math.max(0, now - t);
}

const LINK = /\bhttps?:\/\/[^\s<>"')]+/gi;

/** A cheap check for mail that looks like bulk advertising instead of a person writing. Returns the reason, or null. */
export function looksBulk(body: string): string | null {
  const links = new Set((body.match(LINK) ?? []).map((l) => l.toLowerCase()));
  if (links.size > 5) return "Too many links for a personal message";
  return null;
}
