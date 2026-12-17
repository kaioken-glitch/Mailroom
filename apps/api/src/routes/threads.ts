import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { currentUser, requireAuth, type Authenticator } from "../middleware/auth";
import type { ThreadReadStore } from "../modules/threads/types";

const listQuery = z.object({
  category: z.enum(["support", "update", "promo", "security"]).optional(),
  status: z.enum(["open", "update", "resolved"]).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(30),
  before: z.iso.datetime({ offset: true }).optional(),
});
const idParam = z.string().uuid();
const statusBody = z.object({ status: z.enum(["open", "resolved"]) });

const issues = (error: z.ZodError) => error.issues.map((i) => ({ path: i.path.join("."), message: i.message }));

export interface ThreadsRouteDeps {
  authenticate?: Authenticator;
  store: ThreadReadStore;
}

export function createThreadsRouter({ authenticate, store }: ThreadsRouteDeps): Router {
  const router = Router();

  router.use(requireAuth(authenticate));
  router.use(
    rateLimit({
      windowMs: 60_000,
      limit: 120,
      standardHeaders: "draft-7",
      legacyHeaders: false,
      keyGenerator: (_req, res) => currentUser(res).id,
    }),
  );

  // Badge numbers for the home screen. Declared before "/:id" so "counts" isn't read as an id.
  router.get("/counts", async (_req, res) => {
    res.json(await store.counts(currentUser(res).id));
  });

  router.get("/", async (req, res) => {
    const q = listQuery.safeParse(req.query);
    if (!q.success) {
      res.status(400).json({ error: "Invalid request", issues: issues(q.error) });
      return;
    }
    const threads = await store.listThreads(currentUser(res).id, q.data);
    const last = threads.at(-1);
    res.json({
      threads,
      // Pass this back as ?before= to load the next page; null when this was the last one.
      nextBefore: threads.length === q.data.limit && last ? last.lastMessageAt : null,
    });
  });

  router.get("/:id", async (req, res) => {
    const id = idParam.safeParse(req.params.id);
    if (!id.success) {
      res.status(404).json({ error: "Thread not found" });
      return;
    }
    const userId = currentUser(res).id;
    // Both reads filter by user, so they can safely run together: one wait instead of two.
    const [thread, messages] = await Promise.all([store.getThread(userId, id.data), store.listMessages(userId, id.data)]);
    if (!thread) {
      res.status(404).json({ error: "Thread not found" });
      return;
    }
    res.json({ thread, messages });
  });

  // Opening a thread in the UI calls this. Kept separate so a plain GET never changes data.
  router.post("/:id/read", async (req, res) => {
    const id = idParam.safeParse(req.params.id);
    const userId = currentUser(res).id;
    if (!id.success || !(await store.getThread(userId, id.data))) {
      res.status(404).json({ error: "Thread not found" });
      return;
    }
    await store.markRead(userId, id.data);
    res.status(204).end();
  });

  // "Mark as safe": trusts this sender address for future mail and clears the unverified warning.
  router.post("/:id/trust", async (req, res) => {
    const id = idParam.safeParse(req.params.id);
    const thread = id.success ? await store.trustSender(currentUser(res).id, id.data) : null;
    if (!thread) {
      res.status(404).json({ error: "Thread not found" });
      return;
    }
    res.json({ thread });
  });

  router.patch("/:id", async (req, res) => {
    const id = idParam.safeParse(req.params.id);
    const body = statusBody.safeParse(req.body);
    if (!body.success) {
      res.status(400).json({ error: "Invalid request", issues: issues(body.error) });
      return;
    }
    const updated = id.success ? await store.setStatus(currentUser(res).id, id.data, body.data.status) : null;
    if (!updated) {
      res.status(404).json({ error: "Support thread not found" });
      return;
    }
    res.json({ thread: updated });
  });

  // Swipe-to-delete in the UI. Removes the whole thread and its messages; only the owner can do it.
  router.delete("/:id", async (req, res) => {
    const id = idParam.safeParse(req.params.id);
    if (!id.success || !(await store.deleteThread(currentUser(res).id, id.data))) {
      res.status(404).json({ error: "Thread not found" });
      return;
    }
    res.status(204).end();
  });

  return router;
}
