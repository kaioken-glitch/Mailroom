// apps/web/src/lib/authStorage.ts
//
// Where Supabase keeps the session. In the desktop app it's the main-process store exposed by
// preload.js (written to disk on every change, encrypted with the OS keychain). In a normal browser
// it's plain localStorage, so the web app behaves exactly as before.

type DesktopStore = {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
};

declare global {
  interface Window {
    desktop?: { store?: DesktopStore; onAuthCallback?: (cb: (url: string) => void) => void };
  }
}

const store = typeof window !== "undefined" ? window.desktop?.store : undefined;

export const authStorage = store
  ? {
      async getItem(key: string) {
        const value = await store.getItem(key);
        if (value !== null) return value;
        // One-time move of an existing session out of localStorage, so nobody has to sign in again.
        const old = window.localStorage.getItem(key);
        if (old !== null) {
          await store.setItem(key, old);
          window.localStorage.removeItem(key);
        }
        return old;
      },
      setItem: (key: string, value: string) => store.setItem(key, value),
      removeItem: (key: string) => store.removeItem(key),
    }
  : window.localStorage;