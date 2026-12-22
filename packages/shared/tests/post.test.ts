import { describe, expect, it } from "vitest";
import { signUploadSchema, updatePostSchema } from "../src/index.js";

const accepts = (body: unknown) => updatePostSchema.safeParse(body).success;

describe("updatePostSchema", () => {
  it("cleans tags and removes duplicates", () => {
    expect(updatePostSchema.parse({ tags: [" Node ", "node", "next-js"] }).tags).toEqual([
      "node",
      "next-js",
    ]);
  });

  it.each([{ status: "PUBLISHED" }, { authorId: "x" }, { slug: "x" }, { publishedVersionId: "x" }])(
    "rejects %o",
    (body) => expect(accepts(body)).toBe(false),
  );

  it.each([
    { title: "x".repeat(151) },
    { title: "two\nlines" },
    { draftContent: "x".repeat(100_001) },
    { draftContent: "zero \0" },
    { tags: ["a", "b", "c", "d", "e", "f"] },
    { tags: ["<b>"] },
    { coverImageUrl: "not a url" },
  ])("rejects a bad value", (body) => expect(accepts(body)).toBe(false));

  it("allows an unfinished draft", () => {
    expect(
      accepts({ title: "", excerpt: "", draftContent: "", tags: [], coverImageUrl: null }),
    ).toBe(true);
  });
});

describe("signUploadSchema", () => {
  const MB = 1024 * 1024;
  it.each([
    ["image/png", 5 * MB, true],
    ["image/png", 5 * MB + 1, false],
    ["image/png", 0, false],
    ["image/svg+xml", 10, false],
    ["image/gif", 10, false],
    ["text/html", 10, false],
  ])("%s with %i bytes: %s", (contentType, size, expected) => {
    expect(signUploadSchema.safeParse({ contentType, size }).success).toBe(expected);
  });
});
