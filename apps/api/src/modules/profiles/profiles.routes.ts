import { updateProfileSchema } from "@devproof/shared";
import { Router, type RequestHandler } from "express";
import { validateBody } from "../../middleware/validate.js";
import { createProfileController } from "./profiles.controller.js";
import type { ProfileService } from "./profiles.service.js";

/** Routes under /api/v1/me. */
export function createMeRouter(authenticate: RequestHandler, profiles: ProfileService): Router {
  const controller = createProfileController(profiles);
  const router = Router();

  router.use(authenticate);
  router.get("/", controller.getMe);
  router.patch("/", validateBody(updateProfileSchema), controller.updateMe);
  router.post("/become-author", controller.becomeAuthor);

  return router;
}

/** Routes under /api/v1/profiles. */
export function createProfilesRouter(profiles: ProfileService): Router {
  const router = Router();
  router.get("/:username", createProfileController(profiles).getPublic);
  return router;
}
