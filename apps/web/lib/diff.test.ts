import { expect, it } from "vitest";
import { diffRows } from "@/lib/diff";

const numbers = Array.from({ length: 20 }, (_, i) => `line ${i + 1}`);

it("shows removed and added lines", () => {
  expect(diffRows("a\nb", "a\nc")).toEqual([
    { type: "same", text: "a" },
    { type: "removed", text: "b" },
    { type: "added", text: "c" },
  ]);
});

it("does not mark the last line when text is added after it", () => {
  expect(diffRows("a", "a\nb")).toEqual([
    { type: "same", text: "a" },
    { type: "added", text: "b" },
  ]);
});

it("shows 3 lines around a change and skips the rest", () => {
  const changed = numbers.with(9, "changed");
  const rows = diffRows(numbers.join("\n"), changed.join("\n"));
  expect(rows.map((row) => ("text" in row ? row.text : row.count))).toEqual([
    6,
    "line 7",
    "line 8",
    "line 9",
    "line 10",
    "changed",
    "line 11",
    "line 12",
    "line 13",
    7,
  ]);
});
