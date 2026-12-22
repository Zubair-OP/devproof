/**
 * Returns the path to open after login. Only paths on our own site are allowed. Without this
 * check, a link like /login?next=https://evil.test could send the user to a fake page.
 */
export function safeNext(value: unknown): string {
  const fallback = "/";
  if (typeof value !== "string" || !value.startsWith("/")) return fallback;

  const base = "http://devproof.invalid";
  try {
    // The URL parser sees tricks like "//evil.test" and "/\evil.test" the way a browser does.
    const url = new URL(value, base);
    // "/.//evil.test" is on our site here, but its clean path "//evil.test" is not.
    const isSafe = url.origin === base && !url.pathname.startsWith("//");
    return isSafe ? url.pathname + url.search : fallback;
  } catch {
    return fallback;
  }
}
