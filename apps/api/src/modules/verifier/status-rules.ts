import type { CheckResult, SnippetStatus } from "@devproof/shared";

/** The badge after a check. Null keeps the old badge, because the problem was on our side. */
export function nextStatus(result: CheckResult): SnippetStatus | null {
  if (result === "PASSED") return "WORKING";
  if (result === "FAILED") return "BROKEN";
  return null;
}

/** Only a change from Working to Broken is news. Code that stays broken sends nothing. */
export const needsAlert = (before: SnippetStatus, after: SnippetStatus | null) =>
  before === "WORKING" && after === "BROKEN";
