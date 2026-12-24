import type { PostCheck } from "@devproof/shared";

/** Such as "3 of 4 examples working, 1 not checked". */
export function checkSummary({ working, broken, total }: PostCheck): string {
  const notChecked = total - working - broken;
  const parts = [`${working} of ${total} ${total === 1 ? "example" : "examples"} working`];
  // With one example the badge already says it.
  if (total > 1 && broken > 0) parts.push(`${broken} broken`);
  if (total > 1 && notChecked > 0) parts.push(`${notChecked} not checked`);
  return parts.join(", ");
}
