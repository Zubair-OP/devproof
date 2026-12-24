import type { RequestHandler } from "express";
import type { SnippetService } from "./snippets.service.js";

export function createSnippetController(snippets: SnippetService) {
  const listChecks: RequestHandler = async (req, res) => {
    // router.param has already checked that this is a valid ID.
    res.json({ checks: await snippets.listChecks(String(req.params.id)) });
  };

  return { listChecks };
}
