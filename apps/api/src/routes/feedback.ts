import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { currentUser, requireAuth, type Authenticator } from "../middleware/auth";
import { FeedbackDeliveryError, FeedbackLimitError, type FeedbackService } from "../modules/feedback/service";

const short = (max: number) => z.string().trim().max(max).optional();

const body = z.object({
  kind: z.enum(["bug", "ux", "idea", "other"]),
  message: z.string().trim().min(10, "Tell us a little more (at least 10 characters)").max(4000),
  idempotencyKey: z.string().min(8).max(100),
  context: z
    .object({
      route: short(120),
      theme: short(40),
      style: short(40),
      viewport: short(20),
      platform: short(60),
      userAgent: short(200),
      target: z.enum(["web", "desktop"]).optional(),
    })
    .default({}),
});

export interface FeedbackRouteDeps {
  authenticate?: Authenticator;
  service: FeedbackService;
}

/** POST /api/feedback: a bug report, UI/UX problem, idea or question from inside the app. */
export function createFeedbackRouter({ authenticate, service }: FeedbackRouteDeps): Router {
  const router = Router();
  router.use(requireAuth(authenticate));
  router.use(
    rateLimit({
      windowMs: 3_600_000,
      limit: 8,
      standardHeaders: "draft-7",
      legacyHeaders: false,
      keyGenerator: (_req, res) => currentUser(res).id,
    }),
  );

  router.post("/", async (req, res) => {
    const parsed = body.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid request" });
      return;
    }
    const user = currentUser(res);
    try {
      const result = await service.submit({ ...parsed.data, userId: user.id, email: user.email });
      res.status(201).json({ ref: result.ref });
    } catch (err) {
      if (err instanceof FeedbackLimitError) {
        res.status(429).json({ error: err.message });
        return;
      }
      if (err instanceof FeedbackDeliveryError) {
        res.status(502).json({ error: err.message });
        return;
      }
      throw err;
    }
  });

  return router;
}
