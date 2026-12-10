import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { currentUser, requireAuth, type Authenticator } from "../middleware/auth";
import type { EmailPreferences } from "../modules/preferences/emailPreferences";

const body = z.object({ subscribed: z.boolean() });

export interface EmailPreferencesRouteDeps {
  authenticate?: Authenticator;
  preferences: EmailPreferences;
}

/** GET and PUT /api/email-preferences: the signed-in user's own choice about update and feedback emails. */
export function createEmailPreferencesRouter({ authenticate, preferences }: EmailPreferencesRouteDeps): Router {
  const router = Router();
  router.use(requireAuth(authenticate));
  router.use(
    rateLimit({
      windowMs: 60_000,
      limit: 20,
      standardHeaders: "draft-7",
      legacyHeaders: false,
      keyGenerator: (_req, res) => currentUser(res).id,
    }),
  );
  // Only a confirmed address, so nobody can change the setting for someone else's.
  router.use((_req, res, next) => {
    const user = currentUser(res);
    if (!user.email || !user.emailVerified) {
      res.status(403).json({ error: "Confirm your email address first", code: "unverified" });
      return;
    }
    next();
  });

  router.get("/", async (_req, res) => {
    res.json(await preferences.get(currentUser(res).email as string));
  });

  router.put("/", async (req, res) => {
    const parsed = body.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid request" });
      return;
    }
    res.json(await preferences.set(currentUser(res).email as string, parsed.data.subscribed));
  });

  return router;
}
