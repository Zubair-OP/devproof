import { expect, it } from "vitest";
import { safeNext } from "./safe-next";

it.each(["/settings", "/editor?post=1"])("keeps %s", (path) => {
  expect(safeNext(path)).toBe(path);
});

it.each([
  undefined,
  ["/settings"],
  "",
  "settings",
  "https://evil.test",
  "//evil.test",
  "/\\evil.test",
  "/\t/evil.test",
  "javascript:alert(1)",
])("replaces %j with the home page", (value) => {
  expect(safeNext(value)).toBe("/");
});

it("cannot return a path that a browser reads as another site", () => {
  expect(safeNext("/.//evil.test")).toBe("/");
});
