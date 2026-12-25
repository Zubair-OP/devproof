import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import * as Sentry from "@sentry/node";
import { expect, it } from "vitest";
import { createErrorReporter } from "../src/lib/error-reporter.js";

it("does nothing without an address", () => {
  const report = createErrorReporter({ NODE_ENV: "test" });
  expect(() => report(new Error("boom"))).not.toThrow();
});

it("sends the error without tokens, emails or the name of the server", async () => {
  let sent = "";
  const server = createServer((req, res) => {
    req.on("data", (part: Buffer) => (sent += part.toString()));
    req.on("end", () => res.end("{}"));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;

  const report = createErrorReporter({ NODE_ENV: "test", SENTRY_DSN: `https://key@127.0.0.1/1` });
  // The real address must be https. The test server is not, so only the transport address changes.
  const client = Sentry.getClient();
  const transport = Sentry.makeNodeTransport({
    url: `http://127.0.0.1:${port}/`,
    recordDroppedEvent: () => {},
  });
  Object.assign(client as object, { _transport: transport });

  Sentry.setUser({ email: "sana@devproof.test" });
  report(new Error("No access for sana@devproof.test with Bearer abc.def"), "GET /posts/:slug");
  await Sentry.flush(2000);
  server.close();

  expect(sent).toContain("No access for [email] with Bearer [secret]");
  expect(sent).toContain("GET /posts/:slug");
  expect(sent).toContain('"app":"api"');
  expect(sent).not.toContain("sana@");
  expect(sent).not.toContain("server_name");
});
