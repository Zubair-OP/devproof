import { Router } from "express";
import { createSearchController } from "./search.controller.js";
import type { SearchService } from "./search.service.js";

/** Routes under /api/v1/search. */
export function createSearchRouter(search: SearchService): Router {
  const router = Router();
  router.get("/", createSearchController(search).find);
  return router;
}

/** Routes under /api/v1/tags. */
export function createTagsRouter(search: SearchService): Router {
  const router = Router();
  router.get("/", createSearchController(search).listTags);
  return router;
}
