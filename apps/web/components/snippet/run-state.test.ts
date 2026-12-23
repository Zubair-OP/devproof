import { describe, expect, it } from "vitest";
import { IDLE, LOADING, nextState, type RunState } from "@/components/snippet/run-state";
import type { SandboxEvent } from "@/lib/sandbox";
import { MAX_LINES } from "@/lib/sandbox-boot";

const play = (...events: SandboxEvent[]) => events.reduce(nextState, LOADING);
const log = (text: string): SandboxEvent => ({ type: "log", level: "log", text });
const error = (text: string, line: number | null = null): SandboxEvent => ({
  type: "error",
  text,
  line,
});

describe("nextState", () => {
  it("follows a normal run", () => {
    expect(play({ type: "started" }).status).toBe("running");
    expect(play({ type: "started" }, log("1"), { type: "finished" })).toEqual({
      status: "finished",
      lines: [{ level: "log", text: "1" }],
    });
  });

  it("keeps the output and gives the line of an error", () => {
    const state = play({ type: "started" }, log("before"), error("TypeError: oops", 2));
    expect(state.status).toBe("error");
    expect(state.lines.map(({ text }) => text)).toEqual(["before", "TypeError: oops (line 2)"]);
  });

  it("stays an error when the code finishes afterwards, and becomes one after the end", () => {
    expect(play(error("a"), { type: "finished" }).status).toBe("error");
    expect(play({ type: "finished" }, error("late")).status).toBe("error");
  });

  it.each(["failed", "timeout"] as const)("keeps the output after %s", (type) => {
    expect(play(log("1"), { type })).toMatchObject({ status: type, lines: [{ text: "1" }] });
  });

  it("stops adding lines at the limit, but still shows an error", () => {
    const lines = Array.from({ length: MAX_LINES + 50 }, () => log("x"));
    expect(play(...lines).lines).toHaveLength(MAX_LINES);
    expect(play(...lines, error("oops")).lines.at(-1)?.text).toBe("oops");
  });

  it("does not change the state before", () => {
    const before: RunState = { ...IDLE };
    nextState(before, log("1"));
    expect(before).toEqual(IDLE);
  });
});

it.each([
  ["Chrome", 'TypeError: Failed to resolve module specifier "lodash". Relative references must'],
  ["Firefox", "TypeError: The specifier “lodash” was a bare specifier, but was not remapped"],
  ["Safari", "TypeError: Module name, 'lodash' does not resolve to a valid URL."],
])("explains a package that is not listed in %s", (_browser, text) => {
  expect(play(error(text)).lines[0]?.text).toBe(
    'The package "lodash" is not in the packages list of this block.',
  );
});
