import type { CheckReport } from "@devproof/shared";

// Decides what a finished container means. Only facts from outside the container count: its exit
// code, whether we had to stop it, and the text it printed.

export const TIME_LIMIT = 10_000;
export const MEMORY_LIMIT = "256m";
export const OUTPUT_MAX = 10 * 1024;
const ERROR_MAX = 2000;

export type Outcome = Pick<CheckReport, "result" | "output" | "errorMessage">;

export interface FinishedRun {
  exitCode: number;
  timedOut: boolean;
  outOfMemory: boolean;
  stdout: string;
  stderr: string;
  wasCut: boolean;
}

/** Spaces at the end of a line and empty lines at the end cannot be seen, so they do not count. */
const normalize = (text: string) =>
  text
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+$/gm, "")
    .replace(/\n+$/, "");

export function outputMatches(expected: string, { stdout, wasCut }: FinishedRun): boolean {
  if (!wasCut) return normalize(expected) === normalize(stdout);
  // We kept only the start of the real output, so only the start can be compared.
  const start = Buffer.from(normalize(expected)).subarray(0, OUTPUT_MAX).toString("utf8");
  return start.length > 0 && normalize(start).startsWith(normalize(stdout));
}

export function judge(run: FinishedRun, expectedOutput: string | null): Outcome {
  const output = run.stdout;
  const fail = (errorMessage: string): Outcome => ({
    result: "FAILED",
    output,
    errorMessage: errorMessage.slice(0, ERROR_MAX),
  });

  if (run.timedOut) return fail(`Stopped after ${TIME_LIMIT / 1000} seconds.`);
  // Node.js often notices the limit itself, before Docker has to stop it.
  const isHeapFull = run.exitCode !== 0 && run.stderr.includes("JavaScript heap out of memory");
  if (run.outOfMemory || isHeapFull) return fail("Used more than 256 MB of memory.");
  if (run.exitCode !== 0) {
    return fail(run.stderr.trim() || `The code ended with exit code ${run.exitCode}.`);
  }
  if (expectedOutput !== null && !outputMatches(expectedOutput, run)) {
    return fail("The output is different from the expected output.");
  }
  return { result: "PASSED", output, errorMessage: null };
}

/**
 * npm errors that come from the post itself: the package does not exist, has no version, or its
 * packages do not fit together. A reader who follows the post gets the same error.
 */
const AUTHOR_ERRORS = ["E404", "ETARGET", "ENOVERSIONS", "ERESOLVE"];

/** Everything else, such as a timeout or a registry that is down, is not the fault of the author. */
export function judgeInstall(npmOutput: string): Outcome {
  let error: { code?: unknown; summary?: unknown } | undefined;
  try {
    error = (JSON.parse(npmOutput) as { error?: typeof error }).error;
  } catch {
    // npm was stopped before it could write its answer.
  }
  const code = String(error?.code ?? "UNKNOWN");
  if (AUTHOR_ERRORS.includes(code)) {
    const errorMessage = `npm could not install the packages. ${String(error?.summary ?? code)}`;
    return { result: "FAILED", output: null, errorMessage: errorMessage.slice(0, ERROR_MAX) };
  }
  return systemError(`npm did not work (${code.slice(0, 50)}).`);
}

export const systemError = (errorMessage: string): Outcome => ({
  result: "SYSTEM_ERROR",
  output: null,
  errorMessage,
});

/** The versions that npm chose for the packages of the snippet. */
export function readVersions(npmOutput: string, packages: string[]): Record<string, string> {
  const { add = [] } = JSON.parse(npmOutput) as {
    add?: { name: string; version: string; path: string }[];
  };
  return Object.fromEntries(
    packages.flatMap((name) => {
      // Not a copy that only another package uses.
      const found = add.find(({ path }) => path === `/work/node_modules/${name}`);
      return found ? [[name, found.version]] : [];
    }),
  );
}
