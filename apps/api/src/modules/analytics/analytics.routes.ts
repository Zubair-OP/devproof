import { recordViewSchema } from "@devproof/shared";
import { Router, type RequestHandler } from "express";
import { requireRole } from "../../middleware/permissions.js";
import { validateBody, validateId } from "../../middleware/validate.js";
import type { PostService } from "../posts/posts.service.js";
import { createAnalyticsController, createViewController } from "./analytics.controller.js";
import type { AnalyticsService } from "./analytics.service.js";

/** The view route under /api/v1/posts. It has no login, so a view never knows the user. */
export function createViewsRouter(posts: PostService, analytics: AnalyticsService): Router {
  const controller = createViewController(posts, analytics);
  const router = Router();

  router.param("id", validateId);
  router.post("/:id/views", validateBody(recordViewSchema), controller.record);

  return router;
}

/** Routes under /api/v1/me/analytics. */
export function createAnalyticsRouter(
  authenticate: RequestHandler,
  analytics: AnalyticsService,
): Router {
  const controller = createAnalyticsController(analytics);
  const router = Router();

  router.get("/", authenticate, requireRole("AUTHOR"), controller.get);

  return router;
}
