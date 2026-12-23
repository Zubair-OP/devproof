import { publishPostSchema, updatePostSchema } from "@devproof/shared";
import { Router, type RequestHandler } from "express";
import { allowVisitors } from "../../middleware/authenticate.js";
import { requireOwner, requireRole } from "../../middleware/permissions.js";
import { validateBody, validateId } from "../../middleware/validate.js";
import { createPostController, postId } from "./posts.controller.js";
import type { PostService } from "./posts.service.js";

/** Routes under /api/v1/posts. */
export function createPostsRouter(authenticate: RequestHandler, posts: PostService): Router {
  const controller = createPostController(posts);
  const findOwner = (req: Parameters<typeof postId>[0]) => posts.findOwnerId(postId(req));
  const author = [authenticate, requireRole("AUTHOR")];
  const owner = [...author, requireOwner(findOwner)];
  const ownerOrAdmin = [...author, requireOwner(findOwner, { allowAdmin: true })];
  const router = Router();

  router.param("id", validateId);
  router.post("/", author, controller.create);
  router.get("/", controller.listPublic);
  router.get("/:slug", controller.getPublic);
  router.patch("/:id", owner, validateBody(updatePostSchema), controller.update);
  router.delete("/:id", ownerOrAdmin, controller.remove);
  router.post("/:id/publish", owner, validateBody(publishPostSchema), controller.publish);
  router.post("/:id/archive", ownerOrAdmin, controller.archive);
  router.get("/:id/versions", allowVisitors(authenticate), controller.listVersions);
  router.get("/:id/versions/:number", allowVisitors(authenticate), controller.getVersion);

  return router;
}

/** Routes under /api/v1/me/posts. */
export function createMyPostsRouter(authenticate: RequestHandler, posts: PostService): Router {
  const controller = createPostController(posts);
  const router = Router();

  router.param("id", validateId);
  router.use(authenticate, requireRole("AUTHOR"));
  router.get("/", controller.listOwn);
  router.get("/:id", controller.getOwn);

  return router;
}
