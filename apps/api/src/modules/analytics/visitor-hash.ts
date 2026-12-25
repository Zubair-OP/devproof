import { createHmac } from "node:crypto";

/** Midnight UTC, `daysAgo` days before `now`. */
export const utcDay = (now: Date, daysAgo = 0) =>
  new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - daysAgo));

/**
 * The same visitor gets the same hash for one post on one day, and another one the next day.
 * Without the secret, somebody with the database could try all IP addresses and find the right one.
 */
export function visitorHash(
  secret: string,
  { day, postId, ip, userAgent }: { day: Date; postId: string; ip: string; userAgent: string },
): string {
  const text = JSON.stringify([day.toISOString(), postId, ip, userAgent]);
  return createHmac("sha256", secret).update(text).digest("base64url");
}
