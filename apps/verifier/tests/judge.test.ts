import { CHECK_ERROR_MAX, checkReportSchema, OUTPUT_MAX } from "@devproof/shared";
import { describe, expect, it } from "vitest";
import { judge, judgeInstall, readVersions, type FinishedRun } from "../src/judge.ts";

const finished = (change: Partial<FinishedRun> = {}): FinishedRun => ({
  exitCode: 0,
  timedOut: false,
  outOfMemory: false,
  stdout: "6\n",
  stderr: "",
  wasCut: false,
  ...change,
});

describe("judge", () => {
  it.each([
    ["no expected output", finished(), null],
    ["the same output", finished(), "6"],
    ["other line ends and spaces at the end", finished({ stdout: "a  \r\nb\r\n\n" }), "a\nb"],
    ["warnings", finished({ stderr: "(node:1) Warning: x" }), "6"],
    ["no output as expected", finished({ stdout: "" }), ""],
  ])("passes with %s", (_name, run, expected) => {
    expect(judge(run, expected)).toEqual({
      result: "PASSED",
      output: run.stdout,
      errorMessage: null,
    });
  });

  it.each([
    ["an error", finished({ exitCode: 1, stderr: "TypeError: x" }), "TypeError: x"],
    ["an exit code without text", finished({ exitCode: 125 }), "exit code 125"],
    ["a timeout", finished({ exitCode: 137, timedOut: true }), "10 seconds"],
    ["too much memory", finished({ exitCode: 137, outOfMemory: true }), "256 MB"],
    [
      "a full heap",
      finished({ exitCode: 134, stderr: "FATAL ERROR: JavaScript heap out of memory" }),
      "256 MB",
    ],
    ["other output", finished({ stdout: "7\n" }), "different"],
    ["more output than expected", finished({ stdout: "6\n7\n" }), "different"],
  ])("fails with %s", (_name, run, message) => {
    const outcome = judge(run, "6");
    expect(outcome.result).toBe("FAILED");
    expect(outcome.errorMessage).toContain(message);
  });

  it("compares only the kept part of very long output", () => {
    const stdout = "x".repeat(OUTPUT_MAX);
    const run = finished({ stdout, wasCut: true });
    expect(judge(run, "x".repeat(20_000)).result).toBe("PASSED");
    expect(judge(run, "x".repeat(20)).result).toBe("FAILED");
    expect(judge(run, `y${"x".repeat(20_000)}`).result).toBe("FAILED");
  });

  it("makes results that the API accepts", () => {
    const outcome = judge(finished({ exitCode: 1, stderr: "e".repeat(OUTPUT_MAX) }), null);
    expect(outcome.errorMessage).toHaveLength(CHECK_ERROR_MAX);
    const report = {
      snippetId: "00000000-0000-4000-8000-000000000001",
      ticket: "t",
      ...outcome,
      nodeVersion: "v26.13.0",
      resolvedPackages: { "@scope/a": "1.0.0-beta.1+build" },
      durationMs: 5,
    };
    expect(checkReportSchema.safeParse(report).success).toBe(true);
  });
});

describe("judgeInstall", () => {
  const npm = (code: string) => JSON.stringify({ error: { code, summary: `${code} happened` } });

  it.each(["E404", "ETARGET", "ERESOLVE"])("%s is a problem in the post", (code) => {
    const outcome = judgeInstall(npm(code));
    expect(outcome.result).toBe("FAILED");
    expect(outcome.errorMessage).toContain(`${code} happened`);
  });

  it.each([
    npm("ECONNREFUSED"),
    npm("ETIMEDOUT"),
    npm("E500"),
    npm("E503"),
    npm("E429"),
    npm("ENOSPC"),
    npm("EALLOWGIT"),
    "{}",
    "",
    "Killed",
  ])("%s is not the fault of the author", (text) => {
    expect(judgeInstall(text).result).toBe("SYSTEM_ERROR");
  });
});

it("reads the versions of the packages in the post, not of their packages", () => {
  const add = [
    { name: "a", version: "2.0.0", path: "/work/node_modules/b/node_modules/a" },
    { name: "a", version: "1.0.0", path: "/work/node_modules/a" },
    { name: "@x/b", version: "3.0.0", path: "/work/node_modules/@x/b" },
    { name: "c", version: "4.0.0", path: "/work/node_modules/c" },
  ];
  expect(readVersions(JSON.stringify({ add }), ["a", "@x/b"])).toEqual({
    a: "1.0.0",
    "@x/b": "3.0.0",
  });
});
