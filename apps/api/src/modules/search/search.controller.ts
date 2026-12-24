import { searchQuerySchema } from "@devproof/shared";
import type { RequestHandler } from "express";
import { z } from "zod";
import { parseInput } from "../../middleware/validate.js";
import type { SearchService } from "./search.service.js";

const searchQuery = searchQuerySchema.extend({
  // "rank_id", as the search returns it.
  cursor: z
    .string()
    .transform((value) => value.split("_"))
    .pipe(z.tuple([z.coerce.number<string>().min(0), z.uuid()]))
    .transform(([rank, id]) => ({ rank, id }))
    .optional(),
});

export function createSearchController(search: SearchService) {
  const find: RequestHandler = async (req, res) => {
    const { working, ...options } = parseInput(searchQuery, req.query);
    res.json(await search.search({ ...options, workingOnly: working !== undefined }));
  };

  const listTags: RequestHandler = async (_req, res) => {
    res.json({ tags: await search.listTags() });
  };

  return { find, listTags };
}
