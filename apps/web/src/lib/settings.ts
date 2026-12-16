export interface Settings {
  name: string;
  pushEnabled: boolean;
  notifySupportReplies: boolean;
  notifyUpdates: boolean;
  notifyStatusChanges: boolean;
  notifyPromotions: boolean;
  digest: "off" | "daily" | "weekly";
  digestTime: string;
  quietHours: boolean;
  quietFrom: string;
  quietTo: string;
  hideContentInNotifications: boolean;
  nudgeAfterDays: 0 | 3 | 7 | 14;
  autoResolveAfterDays: 0 | 14 | 30 | 60;
  showAwaitingBadges: boolean;
  groupUpdatesByCompany: boolean;
  promoHandling: "keep" | "delete7" | "delete30";
  logImportantFacts: boolean;
  forwardSecurityMail: boolean;
  notifyOnForward: boolean;
  signature: string;
  undoSendSeconds: 0 | 5 | 10 | 30;
  replyFrame: boolean;
  hiddenTemplates: string[];
  customTemplates: CustomTemplate[];
  blockRemoteImages: boolean;
  theme:
    | "system"
    | "navy"
    | "light"
    | "dark"
    | "mailroom"
    | "blueprint"
    | "daylight"
    | "macos"
    | "windows"
    | "apple-modern"
    | "ocean-breeze"
    | "earthy-minimal"
    | "mint"
    | "midnight-neon";
  density: "comfortable" | "compact";
  textSize: "normal" | "large" | "xl";
  contrast: "standard" | "more";
}

export type BoolKey = {
  [K in keyof Settings]: Settings[K] extends boolean ? K : never;
}[keyof Settings];

export interface CustomTemplate {
  id: string;
  label: string;
  body: string;
}

export const defaults: Settings = {
  name: "",
  pushEnabled: false,
  notifySupportReplies: true,
  notifyUpdates: true,
  notifyStatusChanges: true,
  notifyPromotions: false,
  digest: "off",
  digestTime: "08:00",
  quietHours: false,
  quietFrom: "22:00",
  quietTo: "07:00",
  hideContentInNotifications: false,
  nudgeAfterDays: 7,
  autoResolveAfterDays: 0,
  showAwaitingBadges: true,
  groupUpdatesByCompany: false,
  promoHandling: "keep",
  logImportantFacts: true,
  forwardSecurityMail: true,
  notifyOnForward: true,
  signature: "",
  undoSendSeconds: 10,
  replyFrame: true,
  hiddenTemplates: [],
  customTemplates: [],
  blockRemoteImages: true,
  theme: "navy",
  density: "comfortable",
  textSize: "normal",
  contrast: "standard",
};

export const presets = {
  calm: {
    notifySupportReplies: true,
    notifyUpdates: false,
    notifyStatusChanges: false,
    notifyPromotions: false,
    digest: "daily",
  },
  balanced: {
    notifySupportReplies: true,
    notifyUpdates: true,
    notifyStatusChanges: true,
    notifyPromotions: false,
    digest: "off",
  },
  everything: {
    notifySupportReplies: true,
    notifyUpdates: true,
    notifyStatusChanges: true,
    notifyPromotions: true,
    digest: "off",
  },
} satisfies Record<string, Partial<Settings>>;

const KEY = "mailroom.settings";

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...defaults, ...JSON.parse(raw) } : defaults;
  } catch {
    return defaults;
  }
}

/** True on a device that has never saved settings, so the one-time theme picker can show. */
export function isFirstRun(): boolean {
  try {
    return localStorage.getItem(KEY) === null;
  } catch {
    return false;
  }
}


export function saveSettings(s: Settings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* storage unavailable, settings last for this session only */
  }
}

const media = window.matchMedia("(prefers-color-scheme: dark)");

export function applyAppearance(s: Pick<Settings, "theme" | "density" | "textSize" | "contrast">) {
  const root = document.documentElement;
  const dark = s.theme === "dark" || (s.theme === "system" && media.matches);
  // One design for every theme: a theme only changes colour. "system" resolves to light or dark.
  root.dataset.theme = s.theme === "system" ? (dark ? "dark" : "light") : s.theme;
  root.dataset.style = "clean";
  root.dataset.density = s.density;
  root.dataset.text = s.textSize;
  root.dataset.contrast = s.contrast;
}

export function watchSystemTheme() {
  media.addEventListener("change", () => applyAppearance(loadSettings()));
}

/** Fired after the theme changes outside the Settings page, so open screens can re-read it. */
export const SETTINGS_EVENT = "mailroom:settings";

export type Scheme = "light" | "dark" | "system";
const DARK_THEMES: Settings["theme"][] = ["dark", "navy", "midnight-neon"];

/** Whether a theme reads as light or dark, for the quick switch in the account menu. */
export function schemeOf(theme: Settings["theme"]): Scheme {
  return theme === "system" ? "system" : DARK_THEMES.includes(theme) ? "dark" : "light";
}

/** Quick light, dark or system switch. A theme that already has the chosen scheme is kept, so Navy & Gold stays Navy & Gold on "Dark". */
export function setScheme(scheme: Scheme) {
  const current = loadSettings();
  if (schemeOf(current.theme) === scheme) return;
  const next: Settings = { ...current, theme: scheme };
  saveSettings(next);
  applyAppearance(next);
  window.dispatchEvent(new Event(SETTINGS_EVENT));
}
