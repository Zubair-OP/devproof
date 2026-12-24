import { appendFileSync, writeFileSync } from "node:fs";
import type { QueuedSnippet } from "@devproof/shared";
import { callApi } from "./api.ts";
import { QUEUE_FILE, requiredEnv } from "./config.ts";

// Job 1. Asks the API which snippets to test and saves them for the next job. It has the secret,
// so it never runs any of this code.

const runId = requiredEnv("RUN_ID");
const { snippets } = await callApi<{ snippets: QueuedSnippet[] }>(
  `/queue?runId=${encodeURIComponent(runId)}`,
);
writeFileSync(QUEUE_FILE, JSON.stringify(snippets));
console.log(`Got ${snippets.length} snippets.`);

// The workflow skips the other jobs when there is nothing to do.
if (process.env.GITHUB_OUTPUT) {
  appendFileSync(process.env.GITHUB_OUTPUT, `count=${snippets.length}\n`);
}
