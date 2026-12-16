// Several Mailroom accounts on one device.
//
// Supabase keeps exactly one active session. To offer "switch account" we also keep the sign-in
// (access + refresh token) of every account the person has added, in the same place Supabase keeps
// its own session: the OS-keychain-encrypted store in the desktop app, localStorage in a browser.
// Switching is supabase.auth.setSession() with the saved tokens. Tokens rotate whenever they are
// refreshed, so AuthProvider re-saves the active account's session on every auth event.

import type { Session } from "@supabase/supabase-js";
import { authStorage } from "./authStorage";
import { supabase } from "./supabase";
import { displayName } from "./user";

export interface SavedAccount {
  id: string;
  email: string;
  name: string;
  accessToken: string;
  refreshToken: string;
  savedAt: number;
}

export const ACCOUNTS_EVENT = "mailroom:accounts";
export const MAX_ACCOUNTS = 5;
const KEY = "mailroom.accounts.v1";

const changed = () => window.dispatchEvent(new Event(ACCOUNTS_EVENT));

export async function loadAccounts(): Promise<SavedAccount[]> {
  try {
    const raw = await authStorage.getItem(KEY);
    const list = raw ? (JSON.parse(raw) as SavedAccount[]) : [];
    return Array.isArray(list) ? list.filter((a) => a?.id && a.refreshToken) : [];
  } catch {
    return [];
  }
}

async function write(list: SavedAccount[]) {
  await authStorage.setItem(KEY, JSON.stringify(list));
  changed();
}

/** Save (or refresh) the sign-in for the account in this session. */
export async function rememberSession(session: Session): Promise<void> {
  const list = await loadAccounts();
  const entry: SavedAccount = {
    id: session.user.id,
    email: session.user.email ?? "",
    name: displayName(session.user),
    accessToken: session.access_token,
    refreshToken: session.refresh_token,
    savedAt: Date.now(),
  };
  const i = list.findIndex((a) => a.id === entry.id);
  if (i >= 0) list[i] = entry;
  else if (list.length < MAX_ACCOUNTS) list.push(entry);
  else return;
  await write(list);
}

export async function forgetAccount(id: string): Promise<void> {
  const list = await loadAccounts();
  await write(list.filter((a) => a.id !== id));
}

/** Make a saved account the active one. Throws if its sign-in has expired (and forgets it). */
export async function switchAccount(id: string): Promise<void> {
  const target = (await loadAccounts()).find((a) => a.id === id);
  if (!target) throw new Error("That account isn't saved on this device.");
  const { data: current } = await supabase.auth.getSession();
  if (current.session?.user.id === id) return;
  if (current.session) await rememberSession(current.session); // keep the latest tokens of the one we leave
  const { data, error } = await supabase.auth.setSession({
    access_token: target.accessToken,
    refresh_token: target.refreshToken,
  });
  if (error || !data.session) {
    await forgetAccount(id);
    throw new Error(`The sign-in for ${target.email} has expired. Add it again.`);
  }
  await rememberSession(data.session);
}

/** Save the current account, then drop only the local session so the login page can add another.
 *  scope "local" matters: it does not revoke the tokens we just saved. */
export async function leaveForAddAccount(): Promise<void> {
  const { data } = await supabase.auth.getSession();
  if (data.session) await rememberSession(data.session);
  await supabase.auth.signOut({ scope: "local" });
}

/** Sign out of the active account for good, then fall back to another saved account if there is one. */
export async function signOutActive(): Promise<void> {
  const { data } = await supabase.auth.getSession();
  const id = data.session?.user.id;
  if (id) await forgetAccount(id);
  await supabase.auth.signOut();
  const next = (await loadAccounts())[0];
  if (next) {
    try {
      await switchAccount(next.id);
    } catch {
      /* expired: the person lands on the login page */
    }
  }
}
