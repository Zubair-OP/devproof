import { runIdSchema, type CheckResultsInput } from "@devproof/shared";
import type { RequestHandler } from "express";
import { z } from "zod";
import { parseInput } from "../../middleware/validate.js";
import type { VerifierService } from "./verifier.service.js";

const queueQuery = z.object({ runId: runIdSchema });

export function createVerifierController(secret: string, verifier: VerifierService) {
  const queue: RequestHandler = async (req, res) => {
    const { runId } = parseInput(queueQuery, req.query);
    // Every answer hands out new work, so no cache may keep it.
    res.set("Cache-Control", "no-store");
    res.json({ snippets: await verifier.takeQueue(secret, runId) });
  };

  const results: RequestHandler = async (req, res) => {
    res.json(await verifier.saveResults(secret, req.body as CheckResultsInput));
  };

  return { queue, results };
}
