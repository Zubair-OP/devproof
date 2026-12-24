import { setTimeout as wait } from "node:timers/promises";
import { requiredEnv } from "./config.ts";

const TRIES = 6;
const REQUEST_TIMEOUT = 90_000;

interface RequestOptions {
  method?: "GET" | "POST";
  body?: unknown;
  /** Only the tests use a shorter time. */
  delay?: number;
}

/** True when the same request can work later, for example while a free host wakes up. */
const isTemporary = (status: number) => status === 429 || status >= 500;

/** Calls the verifier routes of our API. The secret goes only to this address. */
export async function callApi<T>(
  path: string,
  { method = "GET", body, delay = 20_000 }: RequestOptions = {},
): Promise<T> {
  const base = new URL(requiredEnv("API_URL"));
  const isLocal = base.hostname === "localhost" || base.hostname === "127.0.0.1";
  // Without https anyone on the way could read the secret.
  if (base.protocol !== "https:" && !isLocal) throw new Error("API_URL must start with https.");

  for (let attempt = 1; ; attempt++) {
    let problem: string;
    let canRetry = true;
    try {
      const response = await fetch(`${base.origin}/api/v1/internal/verifier${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${requiredEnv("VERIFIER_SECRET")}`,
          ...(body !== undefined && { "Content-Type": "application/json" }),
        },
        body: body === undefined ? null : JSON.stringify(body),
        redirect: "error",
        signal: AbortSignal.timeout(REQUEST_TIMEOUT),
      });
      if (response.ok) return (await response.json()) as T;
      problem = `The API answered ${response.status}`;
      canRetry = isTemporary(response.status);
    } catch (error) {
      problem = `The API did not answer (${error instanceof Error ? error.name : "unknown"})`;
    }
    if (!canRetry || attempt === TRIES) throw new Error(problem);
    console.log(`${problem}. Trying again, ${TRIES - attempt} tries left.`);
    await wait(delay);
  }
}
