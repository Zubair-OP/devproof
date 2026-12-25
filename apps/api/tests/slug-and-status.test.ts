import { describe, expect, it } from "vitest";
import { slugify, withRandomEnd } from "../src/lib/slug.js";
import { needsAlert, nextStatus } from "../src/modules/verifier/status-rules.js";
import { createTicket, isValidTicket } from "../src/modules/verifier/tickets.js";

describe("slugs", () => {
  it.each([
    ["Read a File in Node.js", "read-a-file-in-node-js"],
    ["  Über   Café!  ", "uber-cafe"],
    ["-- a -- b --", "a-b"],
    ["../../etc/passwd", "etc-passwd"],
    ["سلام", ""],
    ["", ""],
  ])("%s becomes %s", (title, slug) => {
    expect(slugify(title, 80)).toBe(slug);
  });

  it("cuts a long title without a hyphen at the end", () => {
    const slug = slugify("word ".repeat(40), 80);
    expect(slug.length).toBeLessThanOrEqual(80);
    expect(slug).toMatch(/^word(-word)*(-w|-wo|-wor)?$/);
  });

  it("adds a new end each time", () => {
    expect(withRandomEnd("post")).toMatch(/^post-[a-z0-9]+$/);
    expect(withRandomEnd("post")).not.toBe(withRandomEnd("post"));
  });
});

describe("the status rules", () => {
  it.each([
    ["PASSED", "WORKING"],
    ["FAILED", "BROKEN"],
    ["SYSTEM_ERROR", null],
  ] as const)("%s gives the badge %s", (result, status) => {
    expect(nextStatus(result)).toBe(status);
  });

  it("only Working to Broken is news", () => {
    const statuses = ["NOT_CHECKED", "WORKING", "BROKEN"] as const;
    const news = statuses.flatMap((before) =>
      [...statuses, null].filter((after) => needsAlert(before, after)).map((a) => [before, a]),
    );
    expect(news).toEqual([["WORKING", "BROKEN"]]);
  });
});

describe("tickets", () => {
  const ticket = createTicket("secret", "run-1", "snippet-1");

  it("fits only the same secret, run and snippet", () => {
    expect(isValidTicket("secret", "run-1", "snippet-1", ticket)).toBe(true);
    expect(isValidTicket("other", "run-1", "snippet-1", ticket)).toBe(false);
    expect(isValidTicket("secret", "run-2", "snippet-1", ticket)).toBe(false);
    expect(isValidTicket("secret", "run-1", "snippet-2", ticket)).toBe(false);
    expect(isValidTicket("secret", "run-1", "snippet-1", "short")).toBe(false);
  });
});
