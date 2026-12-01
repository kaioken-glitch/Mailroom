import type { CompanyRow, IngestStore } from "./types";

const SECOND_LEVEL = new Set(["co", "com", "org", "net", "ac", "go", "or", "ne", "gov", "edu"]);

/** "a@mail.eu.jumia.co.ke" -> ["mail.eu.jumia.co.ke", "eu.jumia.co.ke", "jumia.co.ke"], most specific first. */
export function candidateDomains(email: string): string[] {
  const host = email.slice(email.lastIndexOf("@") + 1).trim().toLowerCase();
  const labels = host.split(".").filter(Boolean);
  const out: string[] = [];
  for (let i = 0; i <= labels.length - 2; i++) out.push(labels.slice(i).join("."));
  return out;
}

/** Best-effort registrable domain for grouping mail from senders we have no company row for. */
export function fallbackDomain(email: string): string {
  const labels = email.slice(email.lastIndexOf("@") + 1).trim().toLowerCase().split(".").filter(Boolean);
  const last = labels.at(-1) ?? "";
  const second = labels.at(-2) ?? "";
  const take = last.length === 2 && SECOND_LEVEL.has(second) ? 3 : 2;
  return labels.slice(-take).join(".");
}

export async function matchCompany(
  store: Pick<IngestStore, "findCompaniesByDomains">,
  userId: string,
  senderEmail: string,
): Promise<{ company: CompanyRow | null; senderDomain: string }> {
  const candidates = candidateDomains(senderEmail);
  const rows = candidates.length ? await store.findCompaniesByDomains(userId, candidates) : [];
  // Candidates are ordered most specific first, so the first one with a row wins.
  const company = candidates.map((d) => rows.find((r) => r.domain === d)).find(Boolean) ?? null;
  return { company, senderDomain: company?.domain ?? fallbackDomain(senderEmail) };
}
