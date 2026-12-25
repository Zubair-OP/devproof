import { expect, it, vi } from "vitest";

it("sends an error in the browser without looking up who the visitor is", async () => {
  vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", "https://key@sentry.test/1");
  const send = vi.fn<(address: string, request: { body: unknown }) => Promise<Response>>(
    async () => new Response("{}"),
  );
  vi.stubGlobal("fetch", send);

  const { reportError } = await import("./report-error");
  await reportError(new Error("No access for sana@devproof.test"));

  await vi.waitFor(() => expect(send).toHaveBeenCalled());
  const body = String(send.mock.calls[0]?.[1].body);
  expect(body).toContain("No access for [email]");
  expect(body).toContain('"infer_ip":"never"');
  expect(body).not.toContain("sana@");
});
