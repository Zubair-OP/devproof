import { z } from "zod";

export const CHECK_RESULTS = ["PASSED", "FAILED", "SYSTEM_ERROR"] as const;
export type CheckResult = (typeof CHECK_RESULTS)[number];

export const QUEUE_MAX = 100;
/** Results in one request. 10 KB of output each stays far below the body limit of the API. */
export const RESULTS_PER_REQUEST = 10;
export const OUTPUT_MAX = 10 * 1024;
export const CHECK_ERROR_MAX = 2000;

/** One daily run of GitHub Actions, such as "123456-1". */
export const runIdSchema = z.string().regex(/^[\w-]{1,64}$/, "This run ID is not valid.");

/** What GET /internal/verifier/queue returns for each snippet. */
export interface QueuedSnippet {
  id: string;
  code: string;
  packages: string[];
  expectedOutput: string | null;
  /** Proves that the API gave this snippet to this run. It must come back with the result. */
  ticket: string;
}

/**
 * Text that was printed by the code of an author, so it can hold anything. Control characters go
 * away, except tab and new line. PostgreSQL cannot store the zero character, for example.
 */
const printedText = (max: number) =>
  z
    .string()
    .max(max)
    .transform((value) =>
      value.toWellFormed().replace(/\p{Cc}/gu, (char) => (/[\t\n]/.test(char) ? char : "")),
    );

export const checkReportSchema = z.strictObject({
  snippetId: z.uuid(),
  ticket: z.string().max(100),
  result: z.enum(CHECK_RESULTS),
  output: printedText(OUTPUT_MAX).nullable(),
  errorMessage: printedText(CHECK_ERROR_MAX).nullable(),
  nodeVersion: z
    .string()
    .regex(/^v\d+\.\d+\.\d+$/)
    .nullable(),
  /** The version that npm installed for each package, such as { lodash: "4.17.21" }. */
  resolvedPackages: z
    .record(z.string().max(214), z.string().regex(/^[\w.+-]{1,100}$/))
    .refine((packages) => Object.keys(packages).length <= 5)
    .nullable(),
  durationMs: z.int().min(0).max(3_600_000).nullable(),
});
/** Before the text is cleaned. This is what the daily check sends. */
export type CheckReport = z.input<typeof checkReportSchema>;

/** Body of POST /internal/verifier/results. */
export const checkResultsSchema = z.strictObject({
  runId: runIdSchema,
  results: z.array(checkReportSchema).min(1).max(RESULTS_PER_REQUEST),
});
export type CheckResultsInput = z.infer<typeof checkResultsSchema>;

/** What POST /internal/verifier/results returns. */
export interface CheckResultsSummary {
  saved: number;
  /** Sent twice, deleted in the meantime, or never given to this run. */
  ignored: number;
  emailsSent: number;
  emailsFailed: number;
}

/** One row of GET /snippets/:id/checks. */
export interface SnippetCheck {
  id: string;
  result: CheckResult;
  checkedAt: string;
  output: string | null;
  errorMessage: string | null;
  nodeVersion: string | null;
  packages: Record<string, string>;
  durationMs: number | null;
}
