import { readFileSync } from "node:fs";
import type { CheckReport, CheckResultsSummary } from "@devproof/shared";
import { callApi } from "./api.ts";
import { requiredEnv, RESULTS_FILE } from "./config.ts";

// Job 3. Sends the results to the API. The file comes from the job that ran unknown code, so this
// script only passes it on. The API checks every value.

const PER_REQUEST = 10;

const runId = requiredEnv("RUN_ID");
const reports = JSON.parse(readFileSync(RESULTS_FILE, "utf8")) as CheckReport[];
if (!Array.isArray(reports)) throw new Error("The results file is not a list.");

const total: CheckResultsSummary = { saved: 0, ignored: 0, emailsSent: 0, emailsFailed: 0 };
let failedRequests = 0;

for (let start = 0; start < reports.length; start += PER_REQUEST) {
  try {
    // Sending the same results twice is safe. The API counts them once.
    const summary = await callApi<CheckResultsSummary>("/results", {
      method: "POST",
      body: { runId, results: reports.slice(start, start + PER_REQUEST) },
    });
    for (const key of Object.keys(total) as (keyof CheckResultsSummary)[]) {
      total[key] += summary[key];
    }
  } catch (error) {
    // The other results can still be fine.
    failedRequests++;
    console.log(error instanceof Error ? error.message : "Unknown problem");
  }
}

console.log(
  `Saved ${total.saved}, ignored ${total.ignored}, emails sent ${total.emailsSent}, ` +
    `emails failed ${total.emailsFailed}, requests failed ${failedRequests}.`,
);
// A red run on GitHub tells us that something needs a look.
if (failedRequests > 0 || total.emailsFailed > 0) process.exitCode = 1;
