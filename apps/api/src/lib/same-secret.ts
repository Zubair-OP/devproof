import { createHash, timingSafeEqual } from "node:crypto";

const hash = (value: string) => createHash("sha256").update(value).digest();

/**
 * A normal comparison stops at the first wrong letter, so its time tells how much was right.
 * This one always takes the same time. It needs equal lengths, and hashes always have that.
 */
export const isSameSecret = (sent: string, secret: string) =>
  timingSafeEqual(hash(sent), hash(secret));
