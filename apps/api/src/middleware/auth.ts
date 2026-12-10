import { createHash } from "node:crypto";
import type { RequestHandler, Response } from "express";
import { getSupabase, supabaseConfigured } from "../lib/supabase";

export interface AuthUser {
  id: string;
  email?: string;
  /** True once the signup email address was confirmed (Google sign-in counts). */
  emailVerified?: boolean;
  /** ISO time the account was created. */
  createdAt?: string;
}

export type Authenticator = (token: string) => Promise<AuthUser | null>;

const lookupUser: Authenticator = async (token) => {
  const { data, error } = await getSupabase().auth.getUser(token);
  if (error || !data.user) return null;
  return {
    id: data.user.id,
    email: data.user.email,
    emailVerified: Boolean(data.user.email_confirmed_at),
    createdAt: data.user.created_at,
  };
};

/**
 * Checking a token with Supabase is a network call, and the app makes several API calls at once
 * (list, counts, thread) plus polling. So a verified token is remembered for two minutes, and calls
 * that arrive together share one lookup. Failed lookups are never remembered. The trade-off: a session
 * signed out elsewhere keeps working here for up to two minutes.
 */
const TOKEN_TTL_MS = 120_000;
const MAX_CACHED_TOKENS = 500;
const tokenCache = new Map<string, { at: number; user: Promise<AuthUser | null> }>();

export const supabaseAuthenticator: Authenticator = (token) => {
  const key = createHash("sha256").update(token).digest("hex");
  const now = Date.now();
  const hit = tokenCache.get(key);
  if (hit && now - hit.at < TOKEN_TTL_MS) return hit.user;

  const user = lookupUser(token);
  tokenCache.set(key, { at: now, user });
  const forget = () => {
    if (tokenCache.get(key)?.user === user) tokenCache.delete(key);
  };
  user.then((u) => (u ? undefined : forget()), forget);

  if (tokenCache.size > MAX_CACHED_TOKENS) {
    for (const [k, v] of tokenCache) if (now - v.at >= TOKEN_TTL_MS) tokenCache.delete(k);
    // Still over the cap: drop the oldest entry (a Map iterates in insertion order).
    const oldest = tokenCache.keys().next().value;
    if (tokenCache.size > MAX_CACHED_TOKENS && oldest !== undefined) tokenCache.delete(oldest);
  }
  return user;
};

/** Verifies the Supabase access token from the Authorization header and stores the user on res.locals. */
export function requireAuth(authenticate: Authenticator = supabaseAuthenticator): RequestHandler {
  return async (req, res, next) => {
    if (authenticate === supabaseAuthenticator && !supabaseConfigured()) {
      res.status(503).json({ error: "Service not configured" });
      return;
    }
    const header = req.header("authorization") ?? "";
    const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
    if (!token) {
      res.status(401).json({ error: "Sign in required" });
      return;
    }
    try {
      const user = await authenticate(token);
      if (!user) {
        res.status(401).json({ error: "Invalid or expired session" });
        return;
      }
      res.locals.user = user;
      next();
    } catch (err) {
      next(err);
    }
  };
}

export function currentUser(res: Response): AuthUser {
  return res.locals.user as AuthUser;
}