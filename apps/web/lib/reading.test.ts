import { READ_SECONDS_MAX } from "@devproof/shared";
import { describe, expect, it } from "vitest";
import { createReading, IDLE_MS, scrollDepth } from "./reading";

describe("scrollDepth", () => {
  it.each([
    ["text below the screen", 900, 2000, 800, 0],
    ["top of the text", 300, 2000, 800, 25],
    ["middle", -200, 2000, 800, 50],
    ["past the end", -5000, 2000, 800, 100],
    ["short text that fits", 300, 200, 800, 100],
    ["no text", 300, 0, 800, 0],
  ])("%s", (_name, top, height, screen, expected) => {
    expect(scrollDepth(top, height, screen)).toBe(expected);
  });
});

describe("createReading", () => {
  it("counts only seconds in which somebody can be reading", () => {
    const reading = createReading();
    reading.tick(true, 0);
    reading.tick(true, IDLE_MS - 1);
    reading.tick(true, IDLE_MS);
    reading.tick(false, 0);
    expect(reading.takeNews()?.readSeconds).toBe(2);
  });

  it("stops at the most that the API accepts", () => {
    const reading = createReading();
    for (let second = 0; second < READ_SECONDS_MAX + 10; second++) reading.tick(true, 0);
    expect(reading.takeNews()?.readSeconds).toBe(READ_SECONDS_MAX);
  });

  it("keeps the furthest point, and sends the same numbers only once", () => {
    const reading = createReading();
    expect(reading.takeNews()).toEqual({ readSeconds: 0, maxScroll: 0 });
    expect(reading.takeNews()).toBeNull();
    reading.reach(70);
    reading.reach(30);
    expect(reading.takeNews()).toEqual({ readSeconds: 0, maxScroll: 70 });
    expect(reading.takeNews()).toBeNull();
  });
});
