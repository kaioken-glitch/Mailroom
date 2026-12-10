import { apiFetch } from "./api";

export type FeedbackKind = "bug" | "ux" | "idea" | "other";

export const KINDS: { value: FeedbackKind; label: string; hint: string }[] = [
  { value: "bug", label: "Something's broken", hint: "A button, page or action isn't working" },
  { value: "ux", label: "Looks or feels wrong", hint: "Confusing, hard to read, awkward to use" },
  { value: "idea", label: "An idea", hint: "Something you'd like Mailroom to do" },
  { value: "other", label: "Something else", hint: "A question or anything that doesn't fit" },
];

export const MIN_LENGTH = 10;
export const MAX_LENGTH = 4000;

/** "/ticket/3f2a9c1e-…" becomes "/ticket/:id": the page is useful to the developers, the id is not. */
export function routePattern(pathname: string): string {
  return (
    pathname
      .split("/")
      .map((seg) => (/^[0-9a-f-]{12,}$/i.test(seg) || /^\d+$/.test(seg) ? ":id" : seg))
      .join("/")
      .slice(0, 120) || "/"
  );
}

export interface FeedbackContext {
  route: string;
  theme?: string;
  style?: string;
  viewport: string;
  platform?: string;
  userAgent: string;
  target: "web" | "desktop";
}

/** Only technical details about the app and device. Never the person's mail, name or address. */
export function collectContext(pathname: string): FeedbackContext {
  const root = document.documentElement;
  const platform = (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform ?? navigator.platform;
  return {
    route: routePattern(pathname),
    ...(root.dataset.theme ? { theme: root.dataset.theme } : {}),
    ...(root.dataset.style ? { style: root.dataset.style } : {}),
    viewport: `${window.innerWidth}x${window.innerHeight}`,
    ...(platform ? { platform: platform.slice(0, 60) } : {}),
    userAgent: navigator.userAgent.slice(0, 200),
    target: import.meta.env.VITE_TARGET === "desktop" ? "desktop" : "web",
  };
}

export function sendFeedback(input: {
  kind: FeedbackKind;
  message: string;
  idempotencyKey: string;
  context?: FeedbackContext;
}): Promise<{ ref: string }> {
  return apiFetch<{ ref: string }>("/api/feedback", { method: "POST", body: JSON.stringify(input) });
}
