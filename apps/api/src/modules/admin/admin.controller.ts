import {
  adminSearchSchema,
  REPORT_STATUSES,
  type UpdateReportInput,
  type UpdateUserInput,
} from "@devproof/shared";
import type { RequestHandler } from "express";
import { z } from "zod";
import { dateCursorSchema } from "../../lib/cursor.js";
import { parseInput } from "../../middleware/validate.js";
import type { AdminService } from "./admin.service.js";

const listQuery = z.object({
  q: adminSearchSchema.default(""),
  cursor: dateCursorSchema.optional(),
});
const reportQuery = z.object({
  status: z.enum(REPORT_STATUSES).default("OPEN"),
  cursor: dateCursorSchema.optional(),
});

export function createAdminController(admin: AdminService) {
  const listUsers: RequestHandler = async (req, res) => {
    res.json(await admin.listUsers(parseInput(listQuery, req.query)));
  };

  const updateUser: RequestHandler = async (req, res) => {
    const change = req.body as UpdateUserInput;
    res.json({ user: await admin.updateUser(String(req.params.id), change) });
  };

  const listPosts: RequestHandler = async (req, res) => {
    res.json(await admin.listPosts(parseInput(listQuery, req.query)));
  };

  const listComments: RequestHandler = async (req, res) => {
    res.json(await admin.listComments(parseInput(listQuery, req.query)));
  };

  const listReports: RequestHandler = async (req, res) => {
    const { status, cursor } = parseInput(reportQuery, req.query);
    res.json(await admin.listReports(status, cursor));
  };

  const updateReport: RequestHandler = async (req, res) => {
    const { status } = req.body as UpdateReportInput;
    await admin.updateReport(String(req.params.id), status);
    res.status(204).end();
  };

  return { listUsers, updateUser, listPosts, listComments, listReports, updateReport };
}
