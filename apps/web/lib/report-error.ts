/** So one broken page in a loop cannot use up the free plan of Sentry. */
const MAX_PER_PAGE = 5;
let sent = 0;

/**
 * Tells us about an error in the browser. Sentry is loaded only when something breaks, so it makes
 * no page slower. Without NEXT_PUBLIC_SENTRY_DSN it does nothing.
 */
export async function reportError(error: unknown): Promise<void> {
  const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
  if (!dsn || !(error instanceof Error) || sent >= MAX_PER_PAGE) return;
  // An error with a digest happened on the server, and instrumentation.ts has already sent it.
  if ("digest" in error) return;
  sent++;
  try {
    const Sentry = await import("@/lib/sentry-browser");
    if (!Sentry.getClient()) {
      Sentry.init({
        dsn,
        environment: process.env.NODE_ENV,
        // The default set also collects clicks, addresses and console lines.
        defaultIntegrations: false,
        // Sentry must not note who the visitor is or which IP address they have.
        dataCollection: { userInfo: false },
        integrations: [Sentry.linkedErrorsIntegration()],
        initialScope: { tags: { app: "web-browser" } },
        beforeSend: Sentry.cleanErrorEvent,
      });
    }
    Sentry.captureException(error);
  } catch {
    // The report did not work. The visitor has enough trouble already.
  }
}
