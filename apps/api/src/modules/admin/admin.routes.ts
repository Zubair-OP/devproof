import { updateReportSchema, updateUserSchema } from "@devproof/shared";
import { Router, type RequestHandler } from "express";
import { refuseBanned, requireRole } from "../../middleware/permissions.js";
import { validateBody, validateId } from "../../middleware/validate.js";
import { createAdminController } from "./admin.controller.js";
import type { AdminService } from "./admin.service.js";

/**
 * Routes under /api/v1/admin. The check stands above all of them, so a new route cannot forget it.
 * To archive or delete a post and to delete a comment, admins use the same routes as the owner.
 */
export function createAdminRouter(authenticate: RequestHandler, admin: AdminService): Router {
  const controller = createAdminController(admin);
  const router = Router();

  router.use(authenticate, requireRole("ADMIN"), refuseBanned);
  router.param("id", validateId);
  router.get("/users", controller.listUsers);
  router.patch("/users/:id", validateBody(updateUserSchema), controller.updateUser);
  router.get("/posts", controller.listPosts);
  router.get("/comments", controller.listComments);
  router.get("/reports", controller.listReports);
  router.patch("/reports/:id", validateBody(updateReportSchema), controller.updateReport);

  return router;
}
