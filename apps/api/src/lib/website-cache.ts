import type { Logger } from "pino";
import type { Env } from "../config/env.js";

/** The author waits for this, so it must be short. */
const TIME_LIMIT = 3000;

/** Tells the website that its saved pages are old. If that fails, they are renewed in a minute. */
export function createWebsiteCacheClearer(
  { WEB_ORIGIN, WEB_API_SECRET }: Pick<Env, "WEB_ORIGIN" | "WEB_API_SECRET">,
  logger: Logger,
) {
  return async (): Promise<void> => {
    if (!WEB_API_SECRET) return;
    try {
      const response = await fetch(`${WEB_ORIGIN}/api/revalidate`, {
        method: "POST",
        headers: { Authorization: `Bearer ${WEB_API_SECRET}` },
        signal: AbortSignal.timeout(TIME_LIMIT),
      });
      if (!response.ok) throw new Error(`The website answered ${response.status}`);
    } catch (error) {
      logger.warn({ err: error }, "The cache of the website was not cleared");
    }
  };
}
