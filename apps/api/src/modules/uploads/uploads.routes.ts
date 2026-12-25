import { signUploadSchema, type SignUploadInput } from "@devproof/shared";
import { Router, type RequestHandler } from "express";
import type { Storage } from "../../lib/storage.js";
import { currentProfile } from "../../middleware/authenticate.js";
import { requireRole } from "../../middleware/permissions.js";
import type { Limits } from "../../middleware/rate-limit.js";
import { validateBody } from "../../middleware/validate.js";

/** Routes under /api/v1/uploads. The logic is one call to lib/storage.ts, so it has no service. */
export function createUploadsRouter(
  authenticate: RequestHandler,
  storage: Storage,
  limits: Limits,
): Router {
  const sign: RequestHandler = async (req, res) => {
    const { contentType } = req.body as SignUploadInput;
    res.status(201).json(await storage.signUpload(currentProfile(res).id, contentType));
  };

  const router = Router();
  router.post(
    "/sign",
    authenticate,
    requireRole("AUTHOR"),
    limits.perAccount("upload"),
    validateBody(signUploadSchema),
    sign,
  );
  return router;
}
