import type { RequestHandler, Response } from "express";
import type { Profile } from "../generated/prisma/client.js";
import { AppError } from "../lib/app-error.js";
import type { VerifyToken } from "../lib/token-verifier.js";
import type { ProfileService } from "../modules/profiles/profiles.service.js";

const READ_METHODS = ["GET", "HEAD", "OPTIONS"];

/** Checks the Bearer token and loads the profile from our database. */
export function createAuthenticate(
  verifyToken: VerifyToken,
  profiles: ProfileService,
): RequestHandler {
  return async (req, res, next) => {
    const token = /^Bearer (\S+)$/i.exec(req.headers.authorization ?? "")?.[1];
    const user = token ? await verifyToken(token) : null;
    if (!user) {
      throw new AppError(401, "UNAUTHORIZED", "Please log in to continue.");
    }

    const profile = await profiles.getOrCreate(user);

    // Checked here, so a new write route can never forget it.
    if (profile.isBanned && !READ_METHODS.includes(req.method)) {
      throw new AppError(403, "ACCOUNT_BANNED", "Your account is banned, so you cannot do this.");
    }

    res.locals.profile = profile;
    next();
  };
}

/** The logged in user. Only works on routes behind authenticate. */
export function currentProfile(res: Response): Profile {
  const profile = res.locals.profile as Profile | undefined;
  if (!profile) throw new Error("This route is missing the authenticate middleware");
  return profile;
}
