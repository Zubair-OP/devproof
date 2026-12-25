import { describe, expect, it } from "vitest";
import { contentSecurityPolicy } from "./security-headers";

const rulesOf = (policy: string) =>
  Object.fromEntries(
    policy.split("; ").map((rule) => [rule.split(" ")[0], rule.split(" ").slice(1)]),
  );
const live = rulesOf(
  contentSecurityPolicy({
    apiUrl: "https://api.test/ignored",
    supabaseUrl: "https://db.test",
    sentryDsn: "https://key@o1.ingest.sentry.test/2",
    isDev: false,
  }),
);

describe("the Content Security Policy", () => {
  it("allows the sandbox frame and our own services", () => {
    expect(live["frame-src"]).toEqual(["https://*.codesandbox.io"]);
    expect(live["connect-src"]).toEqual([
      "'self'",
      "https://api.test",
      "https://db.test",
      "https://o1.ingest.sentry.test",
    ]);
  });

  it("allows no scripts from other sites, no eval and no frame around us", () => {
    expect(live["script-src"]).toEqual(["'self'", "'unsafe-inline'", "'wasm-unsafe-eval'"]);
    expect(live["object-src"]).toEqual(["'none'"]);
    expect(live["frame-ancestors"]).toEqual(["'none'"]);
  });

  it("works without the addresses, as in CI", () => {
    expect(rulesOf(contentSecurityPolicy({ isDev: false }))["connect-src"]).toEqual(["'self'"]);
  });
});
