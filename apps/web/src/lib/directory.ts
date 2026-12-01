export interface DirectoryEntry {
  name: string;
  domain: string;
  category: string;
  country: string;
  aliases: string[];
}

const QUICK_NAMES = ["Safaricom", "Kenya Power", "Equity Bank", "Jumia Kenya", "Naivas", "KRA"];

let cache: Promise<DirectoryEntry[]> | null = null;

function parse(text: string): DirectoryEntry[] {
  // A missing file can come back as index.html; only accept a real CSV.
  if (!text.startsWith("name,domain")) return [];
  return text
    .split(/\r?\n/)
    .slice(1)
    .filter(Boolean)
    .map((line) => {
      const [name = "", domain = "", category = "", country = "", aliases = ""] = line.split(",");
      return { name, domain, category, country, aliases: aliases ? aliases.split("|") : [] };
    })
    .filter((e) => e.name && e.domain);
}

/** Loads /companies.csv once. Resolves to [] if it can't be read, so autofill degrades quietly. */
export function loadDirectory(): Promise<DirectoryEntry[]> {
  cache ??= fetch("/companies.csv")
    .then((r) => (r.ok ? r.text() : ""))
    .then(parse)
    .catch(() => []);
  return cache;
}

export function searchDirectory(
  entries: DirectoryEntry[],
  query: string,
  taken: Set<string>,
  limit = 6,
): DirectoryEntry[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const scored: { e: DirectoryEntry; score: number }[] = [];
  for (const e of entries) {
    if (taken.has(e.domain)) continue;
    const name = e.name.toLowerCase();
    const aliases = e.aliases.map((a) => a.toLowerCase());
    let score = 0;
    if (name.startsWith(q)) score = 4;
    else if (aliases.some((a) => a.startsWith(q))) score = 3;
    else if (name.includes(q) || aliases.some((a) => a.includes(q))) score = 2;
    else if (e.domain.includes(q)) score = 1;
    if (score) scored.push({ e, score });
  }
  return scored
    .sort((a, b) => b.score - a.score || a.e.name.localeCompare(b.e.name))
    .slice(0, limit)
    .map((s) => s.e);
}

/** A few common Kenyan companies the user hasn't added yet, for one-tap adding. */
export function quickPicks(entries: DirectoryEntry[], taken: Set<string>): DirectoryEntry[] {
  return QUICK_NAMES.map((n) => entries.find((e) => e.name === n)).filter(
    (e): e is DirectoryEntry => !!e && !taken.has(e.domain),
  );
}