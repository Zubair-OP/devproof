import { describe, expect, it } from "vitest";
import { axisEnd, formatDay, formatSeconds, percentOf } from "./chart";

describe("axisEnd", () => {
  it.each([
    [0, 2],
    [1, 2],
    [3, 4],
    [5, 6],
    [9, 10],
    [10, 10],
    [11, 20],
    [101, 200],
    [850, 1000],
  ])("%i gives %i", (max, expected) => expect(axisEnd(max)).toBe(expected));
});

describe("formatSeconds", () => {
  it.each([
    [0, "0 s"],
    [59, "59 s"],
    [60, "1 min"],
    [125, "2 min 5 s"],
  ])("%i gives %s", (seconds, expected) => expect(formatSeconds(seconds)).toBe(expected));
});

it("formats days and shares", () => {
  expect(formatDay("2026-12-25")).toBe("25 Dec");
  expect(percentOf(1, 3)).toBe(33);
  expect(percentOf(0, 0)).toBe(0);
});
