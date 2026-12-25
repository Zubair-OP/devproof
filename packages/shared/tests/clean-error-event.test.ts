import { describe, expect, it } from "vitest";
import { cleanErrorEvent, cleanErrorText } from "../src/clean-error-event.js";

describe("cleanErrorText", () => {
  it.each([
    ["User sana.malik+1@mail.example.com not found", "User [email] not found"],
    ["Bearer abc123 was refused", "Bearer [secret] was refused"],
    ["jwt eyJhbGciOi.eyJzdWIi.c2ln expired", "jwt [token] expired"],
    ["postgresql://me:pass@db.test:5432/x failed", "postgresql://[secret]@db.test:5432/x failed"],
    ["connect ECONNREFUSED 203.0.113.9:443", "connect ECONNREFUSED [ip]:443"],
    ["connect ECONNREFUSED ::1:4100", "connect ECONNREFUSED [ip]"],
    ["from 2001:db8:1:2:3:4:5:6 and 2001:db8::6", "from [ip] and [ip]"],
    ["at app.js:31:140, 12:30:45", null],
    ["GET https://a.test/x?token=1#y failed", "GET https://a.test/x failed"],
    ["key sb_secret_abc123", "key [secret]"],
    [`body: "${"private words ".repeat(5)}"`, 'body: "[long text]"'],
    ["Cannot read properties of undefined (reading 'id')", null],
  ])("%s", (text, clean) => {
    expect(cleanErrorText(text)).toBe(clean ?? text);
  });

  it("cuts a very long text", () => {
    expect(cleanErrorText("a ".repeat(5000))).toHaveLength(500);
  });
});

it("cleanErrorEvent keeps the error and drops everything about the person", () => {
  const event = {
    event_id: "1",
    tags: { app: "web" },
    user: { ip_address: "203.0.113.9" },
    request: { url: "https://a.test/auth/confirm?token_hash=abc", headers: { cookie: "x" } },
    breadcrumbs: [{ message: "clicked" }],
    extra: { a: 1 },
    server_name: "laptop",
    exception: {
      values: [
        {
          type: "Error",
          value: "Bearer abc",
          stacktrace: {
            frames: [{ filename: "https://a.test/a.js?x=1", vars: { password: "p" }, lineno: 3 }],
          },
        },
        { type: "Error" },
      ],
    },
  };
  expect(cleanErrorEvent(event)).toEqual({
    event_id: "1",
    tags: { app: "web" },
    exception: {
      values: [
        {
          type: "Error",
          value: "Bearer [secret]",
          stacktrace: { frames: [{ filename: "https://a.test/a.js", lineno: 3 }] },
        },
        { type: "Error" },
      ],
    },
  });
  expect(cleanErrorEvent({})).toEqual({});
});
