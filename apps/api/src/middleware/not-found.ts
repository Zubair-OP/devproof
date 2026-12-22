import type { RequestHandler } from "express";
import { AppError } from "../lib/app-error.js";

/** Runs when no route matched the request. */
export const notFound: RequestHandler = () => {
  throw new AppError(404, "ROUTE_NOT_FOUND", "This route does not exist.");
};
