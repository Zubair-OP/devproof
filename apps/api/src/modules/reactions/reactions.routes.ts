import { Router, type RequestHandler } from "express";
import { allowVisitors } from "../../middleware/authenticate.js";
import { validateId } from "../../middleware/validate.js";
import type { PostService } from "../posts/posts.service.js";
import { createBookmarkController, createReactionController } from "./reactions.controller.js";
import type { ReactionService } from "./reactions.service.js";

/** The like and bookmark routes under /api/v1/posts. */
export function createReactionsRouter(
  authenticate: RequestHandler,
  posts: PostService,
  reactions: ReactionService,
): Router {
  const controller = createReactionController(posts, reactions);
  const router = Router();

  router.param("id", validateId);
  router.get("/:id/reactions", allowVisitors(authenticate), controller.get);
  router.put("/:id/like", authenticate, controller.like);
  router.delete("/:id/like", authenticate, controller.unlike);
  router.put("/:id/bookmark", authenticate, controller.bookmark);
  router.delete("/:id/bookmark", authenticate, controller.removeBookmark);

  return router;
}

/** Routes under /api/v1/me/bookmarks. */
export function createBookmarksRouter(
  authenticate: RequestHandler,
  reactions: ReactionService,
): Router {
  const controller = createBookmarkController(reactions);
  const router = Router();

  router.get("/", authenticate, controller.list);

  return router;
}
