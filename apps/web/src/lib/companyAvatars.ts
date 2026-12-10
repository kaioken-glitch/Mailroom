import { useSyncExternalStore } from "react";

/**
 * Custom profile pictures the user uploads for a company (shown on that company's tickets and in the list).
 * Kept in this browser's localStorage as small square images, the same place the company list itself lives,
 * so they do not follow the user to another browser or to the desktop app.
 */

const KEY = "mailroom.companyAvatars";
const SIZE = 192;
const MAX_INPUT_BYTES = 8 * 1024 * 1024;

type Store = Record<string, string>;

const norm = (s: string) => s.trim().toLowerCase();
const listeners = new Set<() => void>();

function read(): Store {
  try {
    const raw = localStorage.getItem(KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? (parsed as Store) : {};
  } catch {
    return {};
  }
}

let cache: Store = read();

function commit(next: Store): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    return false; // storage full or unavailable
  }
  cache = next;
  listeners.forEach((l) => l());
  return true;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY) return;
    cache = read();
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

const lookup = (store: Store, name: string, domain?: string | null) =>
  store[norm(name)] ?? (domain ? store[norm(domain)] : undefined) ?? null;

/** The uploaded picture for a company, or null. Re-renders when it changes. */
export function useCompanyAvatar(name: string, domain?: string | null): string | null {
  const store = useSyncExternalStore(subscribe, () => cache);
  return lookup(store, name, domain);
}

/** Saves the picture under the company's name and domain, so tickets (which only know the name) find it too. */
export function setCompanyAvatar(keys: string[], dataUrl: string): boolean {
  const next = { ...cache };
  for (const k of keys) if (k.trim()) next[norm(k)] = dataUrl;
  return commit(next);
}

export function removeCompanyAvatar(keys: string[]): void {
  const next = { ...cache };
  for (const k of keys) delete next[norm(k)];
  commit(next);
}

/** Centre-crops to a square and shrinks to 192px, so a phone photo becomes a few KB. */
export async function fileToAvatar(file: File): Promise<string> {
  if (!/^image\/(png|jpe?g|webp|gif)$/i.test(file.type)) throw new Error("Choose a PNG, JPG, WebP or GIF image.");
  if (file.size > MAX_INPUT_BYTES) throw new Error("That image is over 8 MB. Choose a smaller one.");
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("Couldn't read that image. Try another file.");
  }
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Couldn't process that image in this browser.");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, SIZE, SIZE);
  bitmap.close();
  const webp = canvas.toDataURL("image/webp", 0.86);
  if (webp.startsWith("data:image/webp")) return webp;
  // Browsers without WebP encoding: JPEG has no transparency, so put the picture on white.
  const flat = document.createElement("canvas");
  flat.width = flat.height = SIZE;
  const fctx = flat.getContext("2d");
  if (!fctx) return webp;
  fctx.fillStyle = "#fff";
  fctx.fillRect(0, 0, SIZE, SIZE);
  fctx.drawImage(canvas, 0, 0);
  return flat.toDataURL("image/jpeg", 0.88);
}