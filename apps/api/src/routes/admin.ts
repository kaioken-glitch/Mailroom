import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { currentUser, requireAuth, type Authenticator } from "../middleware/auth";
import { requireAdmin } from "../middleware/requireAdmin";
import type { AdminStore } from "../modules/admin/adminStore";

export interface AdminRouteDeps {
  authenticate?: Authenticator;
  store: AdminStore;
}

export function createAdminRouter({ authenticate, store }: AdminRouteDeps): Router {
  const router = Router();

  router.use(requireAuth(authenticate));
  router.use(
    rateLimit({
      windowMs: 60_000,
      limit: 60,
      standardHeaders: "draft-7",
      legacyHeaders: false,
      keyGenerator: (_req, res) => currentUser(res).id,
    }),
  );

  // Open to any signed-in user so the web app can decide whether to show /admin.
  // It says nothing beyond "you are / are not an admin".
  router.get("/me", async (_req, res) => {
    const user = currentUser(res);
    res.json({ isAdmin: await store.isAdmin(user.id), email: user.email ?? null });
  });

  // Everything below this line is admin only. Threat tools, the live terminal
  // feed and downtime detail get mounted here in later steps.
  router.use(requireAdmin(store));

  return router;
}
