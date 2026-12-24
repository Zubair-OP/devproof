import { expect, it } from "vitest";
import { checkSummary } from "@/lib/check-summary";

it.each([
  [4, 0, 4, "4 of 4 examples working"],
  [3, 1, 4, "3 of 4 examples working, 1 broken"],
  [1, 1, 4, "1 of 4 examples working, 1 broken, 2 not checked"],
  [0, 0, 1, "0 of 1 example working"],
])("%i working, %i broken, %i in total", (working, broken, total, text) => {
  expect(checkSummary({ status: "WORKING", checkedAt: null, working, broken, total })).toBe(text);
});
