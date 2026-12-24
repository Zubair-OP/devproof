import { Router } from "express";
import { validateId } from "../../middleware/validate.js";
import { createSnippetController } from "./snippets.controller.js";
import type { SnippetService } from "./snippets.service.js";

/** Routes under /api/v1/snippets. */
export function createSnippetsRouter(snippets: SnippetService): Router {
  const controller = createSnippetController(snippets);
  const router = Router();

  router.param("id", validateId);
  router.get("/:id/checks", controller.listChecks);

  return router;
}
