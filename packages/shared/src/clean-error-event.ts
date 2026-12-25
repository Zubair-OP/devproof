// What we send to Sentry when something breaks, in the API and on the website. Both use this file,
// so a token or personal data cannot slip out on one of the two sides.

interface StackFrame {
  filename?: string;
  abs_path?: string;
  vars?: unknown;
}

/** The parts of a Sentry event that we look at. */
interface ErrorEvent {
  exception?: { values?: { value?: string; stacktrace?: { frames?: StackFrame[] } }[] };
}

/** Everything else is dropped: request, user, breadcrumbs, extra, contexts and server name. */
const KEPT = [
  "type",
  "event_id",
  "timestamp",
  "platform",
  "level",
  "environment",
  "release",
  "sdk",
  "tags",
  "exception",
] as const;

const TEXT_MAX = 500;

/** Hides secrets and personal data in a text. */
export function cleanErrorText(text: string): string {
  return (
    text
      // Database errors repeat the values of the query, which can be the text of a user.
      .replace(/(["'`])(?:(?!\1).){40,}\1/gs, "$1[long text]$1")
      .replace(/\beyJ[\w-]+\.[\w-]+\.[\w-]*/g, "[token]")
      .replace(/\b(Bearer|Basic)\s+\S+/gi, "$1 [secret]")
      .replace(/\b(sb_secret_|sb_publishable_|re_|sk_)\w+/g, "[secret]")
      // The name and password in postgresql://user:password@host
      .replace(/:\/\/[^\s/@]+@/g, "://[secret]@")
      .replace(/[^\s@"'<>()[\]/:]+@[^\s@"'<>()]+\.[a-z]{2,}/gi, "[email]")
      .replace(/\b\d{1,3}(\.\d{1,3}){3}\b/g, "[ip]")
      // IPv6, long or short with "::"
      .replace(/\b(?:[0-9a-f]{1,4}:){3,7}[0-9a-f]{1,4}|[0-9a-f:]*::[0-9a-f:]*/gi, "[ip]")
      .replace(/(https?:\/\/[^\s?#"']+)[?#][^\s"']*/g, "$1")
      .slice(0, TEXT_MAX)
  );
}

const withoutQuery = (address?: string) => address?.replace(/[?#].*$/, "");

export function cleanErrorEvent<Event extends ErrorEvent>(event: Event): Event {
  const kept = Object.fromEntries(
    Object.entries(event).filter(([name]) => (KEPT as readonly string[]).includes(name)),
  ) as Event;
  for (const error of kept.exception?.values ?? []) {
    if (error.value) error.value = cleanErrorText(error.value);
    for (const frame of error.stacktrace?.frames ?? []) {
      delete frame.vars;
      frame.filename = withoutQuery(frame.filename);
      frame.abs_path = withoutQuery(frame.abs_path);
    }
  }
  return kept;
}
