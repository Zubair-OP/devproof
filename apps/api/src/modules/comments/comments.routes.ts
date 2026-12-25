import { createCommentSchema, updateCommentSchema } from "@devproof/shared";
import { Router, type Request, type RequestHandler } from "express";
import { requireOwner } from "../../middleware/permissions.js";
import type { Limits } from "../../middleware/rate-limit.js";
import { validateBody, validateId } from "../../middleware/validate.js";
import type { PostService } from "../posts/posts.service.js";
import { createCommentController, createPostCommentController } from "./comments.controller.js";
import type { CommentService } from "./comments.service.js";

/** The comment routes under /api/v1/posts. */
export function createPostCommentsRouter(
  authenticate: RequestHandler,
  posts: PostService,
  comments: CommentService,
  limits: Limits,
): Router {
  const controller = createPostCommentController(posts, comments);
  const router = Router();

  router.param("id", validateId);
  router.get("/:id/comments", controller.list);
  router.post(
    "/:id/comments",
    authenticate,
    limits.perAccount("comment"),
    validateBody(createCommentSchema),
    controller.create,
  );

  return router;
}

/** Routes under /api/v1/comments. */
export function createCommentsRouter(
  authenticate: RequestHandler,
  comments: CommentService,
): Router {
  const controller = createCommentController(comments);
  const findOwner = (req: Request) => comments.findOwnerId(String(req.params.id));
  const owner = [authenticate, requireOwner(findOwner)];
  const ownerOrAdmin = [authenticate, requireOwner(findOwner, { allowAdmin: true })];
  const router = Router();

  router.param("id", validateId);
  router.patch("/:id", owner, validateBody(updateCommentSchema), controller.update);
  router.delete("/:id", ownerOrAdmin, controller.remove);

  return router;
}
