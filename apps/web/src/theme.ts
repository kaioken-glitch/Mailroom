export const THEMES = [
  "navy-gold",
  "apple-modern",
  "ocean-breeze",
  "earthy-minimal",
  "midnight-neon",
] as const;

export type Theme = (typeof THEMES)[number];

export function applyTheme(t: Theme) {
  document.documentElement.dataset.theme = t;
  try {
    localStorage.setItem("theme", t);
  } catch {
    /* storage unavailable, theme just won't persist */
  }
}

export function getTheme(): Theme {
  let t: string | null = null;
  try {
    t = localStorage.getItem("theme");
  } catch {
    /* ignore */
  }
  return THEMES.includes(t as Theme) ? (t as Theme) : "navy-gold";
}

export function loadTheme() {
  applyTheme(getTheme());
}