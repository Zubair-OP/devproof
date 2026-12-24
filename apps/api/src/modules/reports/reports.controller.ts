import type { CreateReportInput } from "@devproof/shared";
import type { RequestHandler } from "express";
import { currentProfile } from "../../middleware/authenticate.js";
import type { ReportService } from "./reports.service.js";

export function createReportController(reports: ReportService) {
  const create: RequestHandler = async (req, res) => {
    await reports.create(currentProfile(res).id, req.body as CreateReportInput);
    res.status(204).end();
  };

  return { create };
}
