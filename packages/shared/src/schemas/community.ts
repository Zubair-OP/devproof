import { z } from "zod";
import { tagSchema, type PublicPostSummary } from "./post.js";
import type { PublicProfile } from "./profile.js";

export const COMMENT_MAX = 2000;
export const REPORT_NOTE_MAX = 500;
export const SEARCH_MAX = 100;

/** Line breaks are fine. Other control characters are not, and PostgreSQL cannot store \0. */
const plainText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use ${max} characters or fewer.`)
    .regex(/^[\P{Cc}\r\n\t]*$/u, "Use normal text only.");

const commentBody = plainText(COMMENT_MAX).min(1, "Write something first.");

/** Body of POST /posts/:id/comments. parentId makes it a reply. */
export const createCommentSchema = z.strictObject({
  body: commentBody,
  parentId: z.uuid().optional(),
});
export type CreateCommentInput = z.infer<typeof createCommentSchema>;

/** Body of PATCH /comments/:id. */
export const updateCommentSchema = z.strictObject({ body: commentBody });
export type UpdateCommentInput = z.infer<typeof updateCommentSchema>;

/** A comment is plain text. The page must show it as text, never as HTML or Markdown. */
export interface Comment {
  id: string;
  body: string;
  /** Null when the comment is deleted. It is only still there because it has replies. */
  author: Pick<PublicProfile, "username" | "displayName" | "avatarUrl"> | null;
  createdAt: string;
  isEdited: boolean;
}

/** A comment with its replies. A reply has no replies of its own. */
export interface CommentThread extends Comment {
  replies: Comment[];
}

/** What GET /posts/:id/comments returns. Newest thread first, oldest reply first. */
export interface CommentPage {
  threads: CommentThread[];
  /** All comments and replies of the post that are not deleted. */
  total: number;
  nextCursor: string | null;
}

/** What GET /posts/:id/reactions returns. For a visitor, liked and bookmarked are false. */
export interface Reactions {
  likeCount: number;
  liked: boolean;
  bookmarked: boolean;
}

export const REPORT_REASONS = ["SPAM", "ABUSIVE", "HARMFUL", "OTHER"] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

/** Body of POST /reports. */
export const createReportSchema = z
  .strictObject({
    postId: z.uuid().optional(),
    commentId: z.uuid().optional(),
    reason: z.enum(REPORT_REASONS, "Choose a reason."),
    note: plainText(REPORT_NOTE_MAX).optional(),
  })
  .refine(({ postId, commentId }) => !postId !== !commentId, "Report one post or one comment.");
export type CreateReportInput = z.infer<typeof createReportSchema>;

/** Query of GET /search. */
export const searchQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .min(1, "Write what you are looking for.")
    .max(SEARCH_MAX, `Use ${SEARCH_MAX} characters or fewer.`)
    .regex(/^\P{Cc}*$/u, "Use one line of normal text."),
  tag: tagSchema.optional(),
  /** "1" keeps only posts with a Working badge. */
  working: z.literal("1").optional(),
});

/** One page of GET /posts, GET /search and GET /me/bookmarks. */
export interface PostPage {
  posts: PublicPostSummary[];
  nextCursor: string | null;
}

/** One row of GET /tags. */
export interface TagCount {
  name: string;
  /** How many published posts have it. */
  posts: number;
}
