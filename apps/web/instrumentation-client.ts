import { reportError } from "@/lib/report-error";

// Next.js runs this file in the browser before the page starts. These two events catch errors that
// no error page shows, for example in a click.
window.addEventListener("error", ({ error }) => void reportError(error));
window.addEventListener("unhandledrejection", ({ reason }) => void reportError(reason));
