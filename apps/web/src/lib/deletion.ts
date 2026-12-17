import { useSyncExternalStore } from "react";
import { apiFetch } from "./api";
import { supabase } from "./supabase";
import { keys, queryClient } from "./queryClient";

/** Switched on with VITE_ENABLE_DELETE=true; the API serves DELETE /api/threads/:id. */
export const canDelete = import.meta.env.VITE_ENABLE_DELETE !== "false";
const UNDO_MS = 7000;

type State = { hidden: ReadonlySet<string>; undo: { id: string; subject: string } | null; error: string | null };
let state: State = { hidden: new Set(), undo: null, error: null };
const timers = new Map<string, number>();
const listeners = new Set<() => void>();
const set = (next: Partial<State>) => { state = { ...state, ...next }; listeners.forEach((l) => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const useDeletion = () => useSyncExternalStore(subscribe, () => state);
const userId = async () => (await supabase.auth.getSession()).data.session?.user.id;
const without = (id: string) => new Set([...state.hidden].filter((x) => x !== id));
const clearUndo = (id: string) => (state.undo?.id === id ? null : state.undo);

/** Hides the row now; the request is only sent once the Undo window has passed. */
export async function scheduleDelete(id: string, subject: string) {
  set({ hidden: new Set(state.hidden).add(id), undo: { id, subject }, error: null });
  const owner = await userId();
  if (!state.hidden.has(id)) return; // already undone
  timers.set(id, window.setTimeout(async () => {
    timers.delete(id);
    set({ undo: clearUndo(id) });
    try {
      // Never send one account's delete with another account's session.
      if ((await userId()) !== owner) { set({ hidden: without(id) }); return; }
      await apiFetch(`/api/threads/${encodeURIComponent(id)}`, { method: "DELETE" });
      await Promise.all([queryClient.invalidateQueries({ queryKey: keys.threads }), queryClient.invalidateQueries({ queryKey: keys.counts })]);
      set({ hidden: without(id) });
    } catch {
      set({ hidden: without(id), error: `Couldn’t delete “${subject}”. It’s back in your list.` });
    }
  }, UNDO_MS));
}

export function undoDelete(id: string) {
  window.clearTimeout(timers.get(id));
  timers.delete(id);
  set({ hidden: without(id), undo: clearUndo(id) });
}

export const dismissError = () => set({ error: null });
