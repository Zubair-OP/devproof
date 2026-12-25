import type { RequestHandler, Response } from "express";
import type { Profile } from "../generated/prisma/client.js";
import { AppError } from "../lib/app-error.js";
import type { RateLimiter } from "../lib/rate-limiter.js";
import type { VerifyToken } from "../lib/token-verifier.js";
import type { ProfileService } from "../modules/profiles/profiles.service.js";
import { checkLimit } from "./rate-limit.js";

const READ_METHODS = ["GET", "HEAD", "OPTIONS"];

/** Checks the Bearer token and loads the profile from our database. */
export function createAuthenticate(
  verifyToken: VerifyToken,
  profiles: ProfileService,
  limiter: RateLimiter,
): RequestHandler {
  return async (req, res, next) => {
    const token = /^Bearer (\S+)$/i.exec(req.headers.authorization ?? "")?.[1];
    const user = token ? await verifyToken(token) : null;
    if (!user) {
      throw new AppError(401, "UNAUTHORIZED", "Please log in to continue.");
    }

    // The limit and the ban are checked here, so a new write route can never forget them.
    const isWrite = !READ_METHODS.includes(req.method);
    // Before the first question to the database, so a flood does not reach it.
    if (isWrite) await checkLimit(limiter, "write", user.id, res);

    const profile = await profiles.getOrCreate(user);
    if (profile.isBanned && isWrite) {
      throw new AppError(403, "ACCOUNT_BANNED", "Your account is banned, so you cannot do this.");
    }

    res.locals.profile = profile;
    next();
  };
}

/** Lets visitors through without a profile. A token that is sent must still be valid. */
export function allowVisitors(authenticate: RequestHandler): RequestHandler {
  return (req, res, next) => (req.headers.authorization ? authenticate(req, res, next) : next());
}

/** The logged in user. Only works on routes behind authenticate. */
export function currentProfile(res: Response): Profile {
  const profile = res.locals.profile as Profile | undefined;
  if (!profile) throw new Error("This route is missing the authenticate middleware");
  return profile;
}
