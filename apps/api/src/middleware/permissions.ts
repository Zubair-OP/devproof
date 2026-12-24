import type { Role } from "@devproof/shared";
import type { Request, RequestHandler } from "express";
import { AppError } from "../lib/app-error.js";
import { currentProfile } from "./authenticate.js";

const RANK: Record<Role, number> = { READER: 0, AUTHOR: 1, ADMIN: 2 };

/** Allows this role and every role above it. */
export function requireRole(role: Role): RequestHandler {
  return (_req, res, next) => {
    if (RANK[currentProfile(res).role] < RANK[role]) {
      throw new AppError(403, "FORBIDDEN", "You do not have permission to do this.");
    }
    next();
  };
}

/**
 * Stops a banned user also when they only read. authenticate lets them read, because most of what
 * they can read is public. The admin pages are not.
 */
export const refuseBanned: RequestHandler = (_req, res, next) => {
  if (currentProfile(res).isBanned) {
    throw new AppError(403, "ACCOUNT_BANNED", "Your account is banned, so you cannot do this.");
  }
  next();
};

/**
 * Allows only the owner of a resource, and admins when allowAdmin is true.
 * findOwnerId returns null when the resource does not exist.
 */
export function requireOwner(
  findOwnerId: (req: Request) => Promise<string | null>,
  { allowAdmin = false } = {},
): RequestHandler {
  return async (req, res, next) => {
    const profile = currentProfile(res);
    const ownerId = await findOwnerId(req);

    if (ownerId === null) {
      throw new AppError(404, "NOT_FOUND", "This does not exist.");
    }
    if (ownerId !== profile.id && !(allowAdmin && profile.role === "ADMIN")) {
      throw new AppError(403, "FORBIDDEN", "You do not have permission to do this.");
    }
    next();
  };
}
