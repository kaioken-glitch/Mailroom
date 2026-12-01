import { companies } from "../mocks/data";

/**
 * Where company logos come from. {domain} is replaced with the company's domain.
 * Set VITE_LOGO_URL in .env to use your own proxy (recommended: it keeps your users'
 * company list private), or set it to an empty string to turn logos off.
 */
const TEMPLATE: string | null =
  import.meta.env.VITE_LOGO_URL === undefined
    ? "https://t1.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&url=https://{domain}&size=128"
    : import.meta.env.VITE_LOGO_URL || null;

const known = new Map<string, string>();
const key = (name: string) => name.trim().toLowerCase();
for (const c of companies) known.set(key(c.name), c.domain);

/** Call this when real companies load (for example in useCompanies) so every avatar finds its logo. */
export function rememberDomain(name: string, domain: string) {
  known.set(key(name), domain);
}

export const domainFor = (name: string) => known.get(key(name)) ?? null;

export const logoUrl = (domain: string | null | undefined) =>
  TEMPLATE && domain ? TEMPLATE.replace("{domain}", encodeURIComponent(domain)) : null;