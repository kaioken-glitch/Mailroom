import type { RequestHandler } from "express";
import type { AdminStore } from "../modules/admin/adminStore";
import { currentUser } from "./auth";

/** Must run after requireAuth. Lets through only users listed in the admins table. */
export function requireAdmin(store: AdminStore): RequestHandler {
  return async (_req, res, next) => {
    try {
      if (!(await store.isAdmin(currentUser(res).id))) {
        res.status(403).json({ error: "Admin access required" });
        return;
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}
