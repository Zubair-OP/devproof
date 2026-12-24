import { z } from "zod";
import type { PublicProfile } from "./profile.js";

export const POST_STATUSES = ["DRAFT", "PUBLISHED", "ARCHIVED"] as const;
export type PostStatus = (typeof POST_STATUSES)[number];

export const SNIPPET_STATUSES = ["NOT_CHECKED", "WORKING", "BROKEN"] as const;
export type SnippetStatus = (typeof SNIPPET_STATUSES)[number];

export const TITLE_MAX = 150;
export const EXCERPT_MAX = 300;
export const CONTENT_MAX = 100_000;
export const CHANGE_NOTE_MAX = 200;
export const TAGS_MAX = 5;

/** PostgreSQL cannot store the zero character. */
const text = (max: number) =>
  z
    .string()
    .max(max, `Use ${max} characters or fewer.`)
    .refine((value) => !value.includes("\0"), "Use normal text only.");

/** One line of text, so line breaks and other control characters are not allowed. */
const line = (max: number) =>
  text(max)
    .trim()
    .regex(/^\P{Cc}*$/u, "Use one line of normal text.");

export const tagSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "A tag cannot be empty.")
  .max(30, "Use 30 characters or fewer for a tag.")
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use letters, numbers and single hyphens in tags.");

export const tagsSchema = z
  .array(tagSchema)
  .max(TAGS_MAX, `Use ${TAGS_MAX} tags or fewer.`)
  .transform((tags) => [...new Set(tags)]);

/**
 * Body of PATCH /posts/:id. A draft can be incomplete, so an empty title is fine here.
 * The object is strict, so nobody can send "status" or "authorId".
 */
export const updatePostSchema = z.strictObject({
  title: line(TITLE_MAX).optional(),
  excerpt: line(EXCERPT_MAX).optional(),
  coverImageUrl: z.url().max(500).nullable().optional(),
  draftContent: text(CONTENT_MAX).optional(),
  tags: tagsSchema.optional(),
});
export type UpdatePostInput = z.infer<typeof updatePostSchema>;

export const publishPostSchema = z.strictObject({
  changeNote: line(CHANGE_NOTE_MAX).optional(),
});
export type PublishPostInput = z.infer<typeof publishPostSchema>;

export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const IMAGE_MAX_BYTES = 5 * 1024 * 1024;

/** Body of POST /uploads/sign. */
export const signUploadSchema = z.strictObject({
  contentType: z.enum(IMAGE_TYPES, "Use a JPEG, PNG or WebP image."),
  size: z.int().min(1, "This file is empty.").max(IMAGE_MAX_BYTES, "Use an image of 5 MB or less."),
});
export type SignUploadInput = z.infer<typeof signUploadSchema>;

export interface SignedUpload {
  /** The browser sends the file here with PUT. */
  uploadUrl: string;
  /** Where the image can be seen after the upload. */
  publicUrl: string;
}

export interface PostSummary {
  id: string;
  slug: string;
  title: string;
  status: PostStatus;
  publishedAt: string | null;
  updatedAt: string;
}

/** One row of GET /me/posts. */
export interface OwnPostSummary extends PostSummary {
  /** Names of the blocks that failed the last check, in the version readers see. */
  brokenSnippets: string[];
}

/** The author's own copy, with the draft. */
export interface EditablePost extends PostSummary {
  excerpt: string;
  coverImageUrl: string | null;
  draftContent: string;
  tags: string[];
  /** The version readers see. Null before the first publish. */
  publishedVersion: number | null;
}

/** One row of GET /posts. It holds only published values, never the draft. */
export interface PublicPostSummary {
  slug: string;
  title: string;
  excerpt: string | null;
  publishedAt: string;
  /** When the version that readers see was published. */
  updatedAt: string;
  tags: string[];
  author: PublicProfile;
  readingMinutes: number;
  /** The result for all runnable blocks together. Null when the post has none. */
  check: PostCheck | null;
}

export interface PostCheck {
  status: SnippetStatus;
  checkedAt: string | null;
  /** How many blocks work, how many are broken, and how many there are. */
  working: number;
  broken: number;
  total: number;
}

/** The last result of one runnable block. */
export interface SnippetState {
  id: string;
  name: string;
  status: SnippetStatus;
  checkedAt: string | null;
  /** False when the author wrote check=off. */
  checkEnabled: boolean;
}

/** What GET /posts/:slug returns. */
export interface PublicPost extends PublicPostSummary {
  id: string;
  coverImageUrl: string | null;
  content: string;
  version: number;
  snippets: SnippetState[];
}

export interface VersionSummary {
  number: number;
  title: string;
  changeNote: string | null;
  createdAt: string;
}

export interface PostVersion extends VersionSummary {
  excerpt: string | null;
  coverImageUrl: string | null;
  content: string;
}
