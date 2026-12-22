import type { RequestHandler, RequestParamHandler } from "express";
import { z, type ZodType } from "zod";
import { AppError } from "../lib/app-error.js";

/** Returns the cleaned value, or stops the request with a 400. */
export function parseInput<T>(schema: ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (result.success) return result.data;

  const issue = result.error.issues[0];
  const field = issue?.path.join(".");
  const message = issue?.message ?? "The request is not valid.";
  throw new AppError(400, "VALIDATION_ERROR", field ? `${field}: ${message}` : message);
}

/** Checks req.body and replaces it with the cleaned value. */
export function validateBody(schema: ZodType): RequestHandler {
  return (req, _res, next) => {
    req.body = parseInput(schema, req.body);
    next();
  };
}

/** For router.param("id", ...). It runs before every route with :id, so none can forget it. */
export const validateId: RequestParamHandler = (_req, _res, next, id) => {
  parseInput(z.uuid("This ID is not valid."), id);
  next();
};
