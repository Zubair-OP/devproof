import { checkResultsSchema } from "@devproof/shared";
import { Router } from "express";
import { validateBody } from "../../middleware/validate.js";
import { requireVerifierSecret } from "../../middleware/verifier-secret.js";
import { createVerifierController } from "./verifier.controller.js";
import type { VerifierService } from "./verifier.service.js";

/** Routes under /api/v1/internal/verifier. Only the daily check on GitHub Actions uses them. */
export function createVerifierRouter(secret: string | undefined, verifier: VerifierService) {
  const router = Router();
  router.use(requireVerifierSecret(secret));
  if (secret) {
    const controller = createVerifierController(secret, verifier);
    router.get("/queue", controller.queue);
    router.post("/results", validateBody(checkResultsSchema), controller.results);
  }
  return router;
}
