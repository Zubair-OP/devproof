import { cleanErrorEvent } from "@devproof/shared";
import * as Sentry from "@sentry/node";
import type { Env } from "../config/env.js";

/** Sends an unexpected error to Sentry. The place is a route such as "GET /posts/:slug". */
export type ReportError = (error: unknown, place?: string) => void;

/** Without SENTRY_DSN it does nothing, for example on a laptop and in tests. */
export function createErrorReporter({
  SENTRY_DSN,
  NODE_ENV,
}: Pick<Env, "SENTRY_DSN" | "NODE_ENV">): ReportError {
  if (!SENTRY_DSN) return () => {};
  Sentry.init({
    dsn: SENTRY_DSN,
    environment: NODE_ENV,
    // The default set also collects requests, console lines and the name of the server.
    defaultIntegrations: false,
    // Sentry must not note who the visitor is or which IP address they have.
    dataCollection: { userInfo: false },
    integrations: [
      Sentry.linkedErrorsIntegration(),
      Sentry.onUncaughtExceptionIntegration(),
      Sentry.onUnhandledRejectionIntegration(),
    ],
    initialScope: { tags: { app: "api" } },
    beforeSend: cleanErrorEvent,
  });
  return (error, place) => {
    Sentry.captureException(error, place ? { tags: { place } } : undefined);
  };
}
