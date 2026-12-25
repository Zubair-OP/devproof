import type { ApiErrorBody } from "@devproof/shared";
import type { ErrorRequestHandler, Request } from "express";
import { AppError } from "../lib/app-error.js";
import type { ReportError } from "../lib/error-reporter.js";

/** Turns errors from express.json() into our own errors. */
function fromBodyParser(error: unknown): AppError | undefined {
  const type = error instanceof Error && "type" in error ? error.type : undefined;

  if (type === "entity.too.large") {
    return new AppError(413, "BODY_TOO_LARGE", "The request body is too large.");
  }
  if (type === "entity.parse.failed") {
    return new AppError(400, "INVALID_JSON", "The request body is not valid JSON.");
  }
  return undefined;
}

/** Such as "GET /api/v1/posts/:slug". The real address could name a person. */
const placeOf = (req: Request) => `${req.method} ${req.baseUrl}${req.route?.path ?? ""}`;

/** Last middleware in the app. Sends every error in the one shared format. */
export function createErrorHandler(reportError: ReportError): ErrorRequestHandler {
  return (error: unknown, req, res, next) => {
    // The response already started, so let Express close the connection.
    if (res.headersSent) {
      next(error);
      return;
    }

    let known = error instanceof AppError ? error : fromBodyParser(error);

    if (!known) {
      // Log the real error for us, but send only a general message to the user.
      req.log.error({ err: error }, "Unexpected error");
      reportError(error, placeOf(req));
      known = new AppError(500, "INTERNAL_ERROR", "Something went wrong. Please try again.");
    }

    // For example Supabase is down. The user gets a clear message and we get the reason.
    if (known.cause) {
      req.log.error({ err: known.cause }, known.message);
      reportError(known.cause, placeOf(req));
    }

    const body: ApiErrorBody = { error: { code: known.code, message: known.message } };
    res.status(known.status).json(body);
  };
}
