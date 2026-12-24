// These files run on GitHub Actions with plain Node.js. They have no npm packages at all, so the
// job that handles code from authors has nothing extra to install or trust.

export const QUEUE_FILE = "queue.json";
export const RESULTS_FILE = "results.json";

export function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is missing.`);
  return value;
}
