import type { RequestHandler } from "express";
import { AppError } from "../lib/app-error.js";
import { isSameSecret } from "../lib/same-secret.js";

/** Lets only the daily check through. */
export function requireVerifierSecret(secret: string | undefined): RequestHandler {
  return (req, _res, next) => {
    if (!secret) {
      throw new AppError(503, "VERIFIER_NOT_READY", "The daily check is not set up yet.");
    }
    const sent = /^Bearer (\S+)$/i.exec(req.headers.authorization ?? "")?.[1] ?? "";
    if (!isSameSecret(sent, secret)) {
      throw new AppError(401, "UNAUTHORIZED", "The verifier secret is missing or wrong.");
    }
    next();
  };
}
