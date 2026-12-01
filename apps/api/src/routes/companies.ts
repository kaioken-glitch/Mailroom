import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { currentUser, requireAuth, type Authenticator } from "../middleware/auth";
import type { ThreadReadStore } from "../modules/threads/types";

export interface CompaniesRouteDeps {
  authenticate?: Authenticator;
  store: Pick<ThreadReadStore, "companySummaries">;
}

/** Companies the user has actually received mail from, with thread counts. Newest activity first. */
export function createCompaniesRouter({ authenticate, store }: CompaniesRouteDeps): Router {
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

  router.get("/", async (_req, res) => {
    const companies = await store.companySummaries(currentUser(res).id);
    companies.sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt));
    res.json({ companies });
  });

  return router;
}
