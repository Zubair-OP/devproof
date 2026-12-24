import { createHash, timingSafeEqual } from "node:crypto";
import type { RequestHandler } from "express";
import { AppError } from "../lib/app-error.js";

const hash = (value: string) => createHash("sha256").update(value).digest();

/** Lets only the daily check through. */
export function requireVerifierSecret(secret: string | undefined): RequestHandler {
  return (req, _res, next) => {
    if (!secret) {
      throw new AppError(503, "VERIFIER_NOT_READY", "The daily check is not set up yet.");
    }
    const sent = /^Bearer (\S+)$/i.exec(req.headers.authorization ?? "")?.[1] ?? "";
    // A normal comparison stops at the first wrong letter, so its time tells how much was right.
    // This one always takes the same time. It needs equal lengths, and hashes always have that.
    if (!timingSafeEqual(hash(sent), hash(secret))) {
      throw new AppError(401, "UNAUTHORIZED", "The verifier secret is missing or wrong.");
    }
    next();
  };
}
