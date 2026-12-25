import { DISPLAY_NAME_MAX, type UpdateProfileInput } from "@devproof/shared";
import { Prisma as PrismaErrors, type Profile } from "../../generated/prisma/client.js";
import { AppError } from "../../lib/app-error.js";
import type { Prisma } from "../../lib/prisma.js";
import type { PublicCache } from "../../lib/public-cache.js";
import { slugify, withRandomEnd } from "../../lib/slug.js";
import type { TokenUser } from "../../lib/token-verifier.js";

/** Our signup form sends display_name. Google sends full_name. */
function firstDisplayName(metadata: TokenUser["metadata"]): string {
  const value = [metadata.display_name, metadata.full_name].find((v) => typeof v === "string");
  const clean = String(value ?? "")
    .replace(/\p{Cc}/gu, " ")
    .trim();
  // Array.from keeps an emoji whole when the name is cut.
  return Array.from(clean).slice(0, DISPLAY_NAME_MAX).join("").trim() || "New member";
}

/** Example: "Sana Malik" becomes "sana-malik-4f9c1a". The email is never used, it is private. */
function firstUsername(displayName: string): string {
  return withRandomEnd(slugify(displayName, 20) || "member");
}

export function createProfileService(prisma: Prisma, cache: PublicCache) {
  return {
    async getOrCreate(user: TokenUser): Promise<Profile> {
      const existing = await prisma.profile.findUnique({ where: { id: user.id } });
      if (existing) return existing;

      const displayName = firstDisplayName(user.metadata);
      for (let attempt = 0; attempt < 3; attempt++) {
        // Two first requests can arrive together. The database keeps one row and
        // skips the other insert, then both requests read that same row.
        await prisma.profile.createMany({
          data: { id: user.id, displayName, username: firstUsername(displayName) },
          skipDuplicates: true,
        });
        const profile = await prisma.profile.findUnique({ where: { id: user.id } });
        if (profile) return profile;
        // Nothing was saved, so another user has this username. Try a new one.
      }
      throw new Error("Could not find a free username");
    },

    async getByUsername(username: string): Promise<Profile> {
      const profile = await prisma.profile.findUnique({ where: { username } });
      if (!profile) throw new AppError(404, "PROFILE_NOT_FOUND", "This profile does not exist.");
      return profile;
    },

    async update(id: string, input: UpdateProfileInput): Promise<Profile> {
      try {
        const profile = await prisma.profile.update({
          where: { id },
          // Fields are listed one by one, so a role can never slip in.
          data: {
            displayName: input.displayName,
            username: input.username,
            bio: input.bio === "" ? null : input.bio,
          },
        });
        // The name of the author stands on every post. A reader has no posts.
        if (profile.role !== "READER") await cache.clear();
        return profile;
      } catch (error) {
        const isDuplicate =
          error instanceof PrismaErrors.PrismaClientKnownRequestError && error.code === "P2002";
        if (isDuplicate) {
          throw new AppError(409, "USERNAME_TAKEN", "This username is taken. Try another one.");
        }
        throw error;
      }
    },

    async becomeAuthor(id: string): Promise<Profile> {
      // Only readers change. An admin who clicks the button must stay an admin.
      await prisma.profile.updateMany({ where: { id, role: "READER" }, data: { role: "AUTHOR" } });
      return prisma.profile.findUniqueOrThrow({ where: { id } });
    },
  };
}

export type ProfileService = ReturnType<typeof createProfileService>;
