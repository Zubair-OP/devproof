import { z } from "zod";

export const ROLES = ["READER", "AUTHOR", "ADMIN"] as const;
export type Role = (typeof ROLES)[number];

/** What everyone can see, also from GET /profiles/:username. */
export interface PublicProfile {
  username: string;
  displayName: string;
  bio: string | null;
  avatarUrl: string | null;
}

/** What GET /me returns. */
export interface Profile extends PublicProfile {
  id: string;
  role: Role;
  isBanned: boolean;
}

/** These names could make a user look like part of the DevProof team. */
const RESERVED_USERNAMES = ["admin", "administrator", "devproof", "moderator", "support"];

export const DISPLAY_NAME_MAX = 50;

export const displayNameSchema = z
  .string()
  .trim()
  .min(1, "Enter your name.")
  .max(DISPLAY_NAME_MAX, `Use ${DISPLAY_NAME_MAX} characters or fewer.`)
  .regex(/^\P{Cc}*$/u, "Use normal text only.");

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, "Use at least 3 characters.")
  .max(30, "Use 30 characters or fewer.")
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use letters, numbers and single hyphens.")
  .refine((name) => !RESERVED_USERNAMES.includes(name), "This username is not available.");

/**
 * Body of PATCH /me. The object is strict, so a request that also sends
 * "role" or "isBanned" is rejected instead of being half accepted.
 */
export const updateProfileSchema = z.strictObject({
  displayName: displayNameSchema.optional(),
  username: usernameSchema.optional(),
  bio: z
    .string()
    .trim()
    .max(300, "Use 300 characters or fewer.")
    // Line breaks are fine. Other control characters are not, and PostgreSQL cannot store \0.
    .regex(/^[\P{Cc}\r\n\t]*$/u, "Use normal text only.")
    .optional(),
});
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
