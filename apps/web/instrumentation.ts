import type { Instrumentation } from "next";

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

/** Next.js runs this once when the server starts. Without the address, Sentry is never loaded. */
export async function register() {
  if (!dsn || process.env.NEXT_RUNTIME !== "nodejs") return;
  const [Sentry, { cleanErrorEvent }] = await Promise.all([
    import("@sentry/node"),
    import("@devproof/shared"),
  ]);
  Sentry.init({
    dsn,
    environment: process.env.NODE_ENV,
    // The default set also collects requests, console lines and the name of the server.
    defaultIntegrations: false,
    // Sentry must not note who the visitor is or which IP address they have.
    dataCollection: { userInfo: false },
    integrations: [Sentry.linkedErrorsIntegration()],
    initialScope: { tags: { app: "web-server" } },
    beforeSend: cleanErrorEvent,
  });
}

/** Next.js calls this for every error while it renders a page. */
export const onRequestError: Instrumentation.onRequestError = async (error, _request, context) => {
  if (!dsn || process.env.NEXT_RUNTIME !== "nodejs") return;
  const Sentry = await import("@sentry/node");
  // The route is "/posts/[slug]". The real address is left out, because it can name a person.
  Sentry.captureException(error, { tags: { place: context.routePath } });
  // Vercel stops the function after the answer, so wait until the report is on its way.
  await Sentry.flush(2000);
};
