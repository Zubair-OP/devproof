import { createReportSchema } from "@devproof/shared";
import { Router, type RequestHandler } from "express";
import type { Limits } from "../../middleware/rate-limit.js";
import { validateBody } from "../../middleware/validate.js";
import { createReportController } from "./reports.controller.js";
import type { ReportService } from "./reports.service.js";

/** Routes under /api/v1/reports. */
export function createReportsRouter(
  authenticate: RequestHandler,
  reports: ReportService,
  limits: Limits,
): Router {
  const controller = createReportController(reports);
  const router = Router();

  router.post(
    "/",
    authenticate,
    limits.perAccount("comment"),
    validateBody(createReportSchema),
    controller.create,
  );

  return router;
}
