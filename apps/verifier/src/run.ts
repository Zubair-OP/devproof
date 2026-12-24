import { readFileSync, writeFileSync } from "node:fs";
import type { CheckReport, QueuedSnippet } from "@devproof/shared";
import { QUEUE_FILE, RESULTS_FILE } from "./config.ts";
import { systemError } from "./judge.ts";
import { buildImage, checkSnippet } from "./sandbox.ts";

// Job 2. Runs the code of authors, each snippet in its own containers. This job has no secrets.
//
// The logs of a public repository are public, and GitHub reads commands such as "::error::" from
// them. So nothing that an author wrote is ever printed here.

/** The job on GitHub stops after 60 minutes. Stop earlier, so the results are still saved. */
const RUN_LIMIT = 50 * 60_000;

const snippets = JSON.parse(readFileSync(QUEUE_FILE, "utf8")) as QueuedSnippet[];
const start = Date.now();
const nodeVersion = await buildImage(`${import.meta.dirname}/..`);
if (nodeVersion === null) console.log("Docker does not work. No code was tested.");

const results: CheckReport[] = [];
for (const [index, snippet] of snippets.entries()) {
  const report = await check(snippet);
  results.push(report);
  // Saved after every snippet, so a crash does not lose the results before it.
  writeFileSync(RESULTS_FILE, JSON.stringify(results));
  console.log(`${index + 1} of ${snippets.length}: ${report.result}, ${report.durationMs} ms`);
}

async function check(snippet: QueuedSnippet): Promise<CheckReport> {
  const failed = (message: string): CheckReport => ({
    snippetId: snippet.id,
    ticket: snippet.ticket,
    ...systemError(message),
    nodeVersion,
    resolvedPackages: null,
    durationMs: null,
  });
  if (nodeVersion === null) return failed("Docker did not work.");
  if (Date.now() - start > RUN_LIMIT) return failed("There was no time left in this run.");
  try {
    // Only the tests use another registry, to act as if npm were down.
    return await checkSnippet(snippet, nodeVersion, process.env.NPM_REGISTRY);
  } catch (error) {
    // One strange snippet must not stop the others.
    console.log(`Unexpected ${error instanceof Error ? error.name : "problem"}`);
    return failed("The check stopped with an error on our side.");
  }
}
