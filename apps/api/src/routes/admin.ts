import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { currentUser, requireAuth, type Authenticator } from "../middleware/auth";
import { requireAdmin } from "../middleware/requireAdmin";
import { recentTraffic, type FeedEntry } from "../lib/requestFeed";
import type { AdminStore } from "../modules/admin/adminStore";
import type { StatusReader } from "../modules/status/statusReader";

export interface AdminRouteDeps {
  authenticate?: Authenticator;
  store: AdminStore;
  status?: StatusReader;
  /** Where the live terminal reads from. Tests swap this out. */
  traffic?: (limit: number) => FeedEntry[];
}

export function createAdminRouter({ authenticate, store, status, traffic = recentTraffic }: AdminRouteDeps): Router {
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

  // The same redacted feed the old public terminal showed: ids and query strings are masked and
  // visitors are short anonymous tags. Richer IP detail arrives with the threat tools.
  router.get("/traffic", (_req, res) => {
    res.set("Cache-Control", "no-store");
    res.json({ entries: traffic(50) });
  });

  router.get("/downtime", async (_req, res) => {
    if (!status) {
      res.status(503).json({ error: "Status data is not configured on this server" });
      return;
    }
    res.set("Cache-Control", "no-store");
    res.json(await status.downtime(50));
  });

  return router;
}
