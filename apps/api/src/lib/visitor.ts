import { createHmac, randomBytes } from "node:crypto";
import type { Request } from "express";
import type { Env } from "../config/env.js";
import { isSameSecret } from "./same-secret.js";

/**
 * One home gets a whole block of IPv6 addresses and can use a new one for every request. The first
 * four groups name the block, so those count as one visitor.
 */
export function networkOf(ip: string): string {
  if (!ip.includes(":") || ip.includes(".")) return ip;
  const [start = "", end] = ip.split("::");
  const head = start.split(":").filter(Boolean);
  const tail = end?.split(":").filter(Boolean) ?? [];
  const zeros = Array.from({ length: Math.max(0, 8 - head.length - tail.length) }, () => "0");
  return [...head, ...zeros, ...tail].slice(0, 4).join(":");
}

/** Finds out who a request without login comes from. */
export function createVisitors({
  WEB_API_SECRET,
  VISITOR_HASH_SECRET,
}: Pick<Env, "WEB_API_SECRET" | "VISITOR_HASH_SECRET">) {
  const hashSecret = VISITOR_HASH_SECRET ?? randomBytes(32);

  /**
   * On Render every request passes Cloudflare, which sets cf-connecting-ip itself. A visitor can
   * put anything in X-Forwarded-For, so that one is not used.
   *
   * The search page is rendered on our website, so there the request comes from Vercel. The website
   * then tells the address of the real visitor, and proves with the secret that it is the website.
   */
  const ip = (req: Request): string => {
    const told = req.get("x-visitor-ip");
    const isWebsite =
      WEB_API_SECRET !== undefined &&
      isSameSecret(req.get("x-website-secret") ?? "", WEB_API_SECRET);
    if (told && isWebsite) return told;
    return req.get("cf-connecting-ip") ?? req.socket.remoteAddress ?? "";
  };

  return {
    ip,
    /** For the rate limits. The address itself is never stored. */
    key: (req: Request): string =>
      createHmac("sha256", hashSecret)
        .update(`rate-limit:${networkOf(ip(req))}`)
        .digest("base64url"),
  };
}

export type Visitors = ReturnType<typeof createVisitors>;
