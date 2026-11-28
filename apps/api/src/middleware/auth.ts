import type { RequestHandler, Response } from "express";
import { getSupabase, supabaseConfigured } from "../lib/supabase";

export interface AuthUser {
  id: string;
  email?: string;
}

export type Authenticator = (token: string) => Promise<AuthUser | null>;

export const supabaseAuthenticator: Authenticator = async (token) => {
  const { data, error } = await getSupabase().auth.getUser(token);
  if (error || !data.user) return null;
  return { id: data.user.id, email: data.user.email };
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