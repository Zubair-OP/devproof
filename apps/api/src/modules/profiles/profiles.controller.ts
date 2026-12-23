import type { Profile, PublicProfile, UpdateProfileInput } from "@devproof/shared";
import type { RequestHandler } from "express";
import type { Profile as ProfileRow } from "../../generated/prisma/client.js";
import { currentProfile } from "../../middleware/authenticate.js";
import type { ProfileService } from "./profiles.service.js";

/** Picks the fields the user may see. */
function toResponse(row: ProfileRow): { profile: Profile } {
  const { id, username, displayName, bio, avatarUrl, role, isBanned } = row;
  return { profile: { id, username, displayName, bio, avatarUrl, role, isBanned } };
}

export function createProfileController(profiles: ProfileService) {
  const getMe: RequestHandler = (_req, res) => {
    res.json(toResponse(currentProfile(res)));
  };

  const updateMe: RequestHandler = async (req, res) => {
    const input = req.body as UpdateProfileInput;
    res.json(toResponse(await profiles.update(currentProfile(res).id, input)));
  };

  const becomeAuthor: RequestHandler = async (_req, res) => {
    res.json(toResponse(await profiles.becomeAuthor(currentProfile(res).id)));
  };

  const getPublic: RequestHandler = async (req, res) => {
    const row = await profiles.getByUsername(String(req.params.username));
    // Only these fields are public. The role and the ID stay private.
    const { username, displayName, bio, avatarUrl } = row;
    const profile: PublicProfile = { username, displayName, bio, avatarUrl };
    res.json({ profile });
  };

  return { getMe, updateMe, becomeAuthor, getPublic };
}
