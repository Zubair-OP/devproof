import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeEach, expect, it } from "vitest";
import { createEmailSender } from "../src/lib/email.js";
import { createBrokenEmail } from "../src/modules/verifier/broken-email.js";

/** What the fake Resend got, and the status codes it gives next. */
const received: { key: string | undefined; body: unknown }[] = [];
let nextStatus: number[] = [];

const server = createServer(async (req, res) => {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  received.push({
    key: String(req.headers["idempotency-key"]),
    body: JSON.parse(Buffer.concat(chunks).toString()),
  });
  const status = nextStatus.shift() ?? 200;
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(status === 200 ? { id: "1" } : { name: "test_error", message: "no" }));
});
await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
process.env.RESEND_BASE_URL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

beforeEach(() => {
  received.length = 0;
  nextStatus = [];
});
afterAll(() => server.close());

const email = { to: "a@devproof.test", subject: "Hi", text: "Text", idempotencyKey: "key-1" };
const send = createEmailSender({ RESEND_API_KEY: "re_test", EMAIL_FROM: "DevProof <x@y.test>" })!;

it("tells the author what broke, also without details, and cuts a long error", () => {
  const input = { title: "T", snippetName: "sum", postUrl: "https://p", editorUrl: "https://e" };
  expect(createBrokenEmail({ ...input, errorMessage: null }).text).toContain("No details.");
  const { text } = createBrokenEmail({ ...input, errorMessage: "x".repeat(5000) });
  expect(text).toContain("x".repeat(600));
  expect(text).not.toContain("x".repeat(601));
});

it("sends plain text with a key", async () => {
  await send(email);
  expect(received).toEqual([
    {
      key: "key-1",
      body: {
        from: "DevProof <x@y.test>",
        to: "a@devproof.test",
        subject: "Hi",
        text: "Text",
      },
    },
  ]);
});

it("tries again with the same key, and gives up after 3 tries", async () => {
  nextStatus = [500];
  await send(email);
  expect(received.map(({ key }) => key)).toEqual(["key-1", "key-1"]);

  nextStatus = [500, 500, 500];
  await expect(send(email)).rejects.toThrow("test_error");
  expect(received).toHaveLength(5);
});

it("is off until both values are set", () => {
  expect(createEmailSender({ RESEND_API_KEY: "re_test" })).toBeNull();
  expect(createEmailSender({ EMAIL_FROM: "x@y.test" })).toBeNull();
});
