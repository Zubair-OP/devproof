import type { RequestHandler } from "express";
import type { ZodType } from "zod";
import { AppError } from "../lib/app-error.js";

/** Checks req.body and replaces it with the cleaned value. */
export function validateBody(schema: ZodType): RequestHandler {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const issue = result.error.issues[0];
      const field = issue?.path.join(".");
      const message = issue?.message ?? "The request is not valid.";
      throw new AppError(400, "VALIDATION_ERROR", field ? `${field}: ${message}` : message);
    }
    req.body = result.data;
    next();
  };
}
