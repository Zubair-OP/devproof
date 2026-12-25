import type { RequestHandler, Response } from "express";
import { AppError } from "../lib/app-error.js";
import type { LimitName, RateLimiter } from "../lib/rate-limiter.js";
import type { Visitors } from "../lib/visitor.js";
import { currentProfile } from "./authenticate.js";

/** Counts one action, or stops the request with a 429. */
export async function checkLimit(
  limiter: RateLimiter,
  name: LimitName,
  who: string,
  res: Response,
): Promise<void> {
  const wait = await limiter.take(name, who);
  if (wait === 0) return;
  res.set("Retry-After", String(wait));
  const time = wait === 1 ? "1 second" : `${wait} seconds`;
  throw new AppError(429, "TOO_MANY_REQUESTS", `That was too fast. Try again in ${time}.`);
}

/** The limits that a route can add. Every write already has one, see authenticate.ts */
export function createLimits(limiter: RateLimiter, visitors: Visitors) {
  return {
    /** For routes behind authenticate. */
    perAccount:
      (name: LimitName): RequestHandler =>
      async (_req, res, next) => {
        await checkLimit(limiter, name, currentProfile(res).id, res);
        next();
      },
    perVisitor:
      (name: LimitName): RequestHandler =>
      async (req, res, next) => {
        await checkLimit(limiter, name, visitors.key(req), res);
        next();
      },
  };
}

export type Limits = ReturnType<typeof createLimits>;
