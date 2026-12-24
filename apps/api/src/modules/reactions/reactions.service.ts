import type { PostPage, Reactions } from "@devproof/shared";
import { toDateCursor, type DateCursor } from "../../lib/cursor.js";
import type { Prisma } from "../../lib/prisma.js";
import { publicFields, toPublicSummary } from "../posts/public-post.js";

const PAGE_SIZE = 20;

export function createReactionService(prisma: Prisma) {
  return {
    /** Without a user it only counts. */
    async get(postId: string, userId?: string): Promise<Reactions> {
      const key = userId && { postId_userId: { postId, userId } };
      const [likeCount, like, bookmark] = await Promise.all([
        prisma.like.count({ where: { postId } }),
        key ? prisma.like.findUnique({ where: key }) : null,
        key ? prisma.bookmark.findUnique({ where: key }) : null,
      ]);
      return { likeCount, liked: like !== null, bookmarked: bookmark !== null };
    },

    // Adding skips a row that is already there, and removing accepts that there is none.
    // So every call is safe to repeat, also twice at the same moment.
    async like(postId: string, userId: string): Promise<void> {
      await prisma.like.createMany({ data: { postId, userId }, skipDuplicates: true });
    },
    async unlike(postId: string, userId: string): Promise<void> {
      await prisma.like.deleteMany({ where: { postId, userId } });
    },
    async bookmark(postId: string, userId: string): Promise<void> {
      await prisma.bookmark.createMany({ data: { postId, userId }, skipDuplicates: true });
    },
    async removeBookmark(postId: string, userId: string): Promise<void> {
      await prisma.bookmark.deleteMany({ where: { postId, userId } });
    },

    /** Last saved first. A post that was archived is left out until it is published again. */
    async listBookmarks(userId: string, cursor?: DateCursor): Promise<PostPage> {
      const rows = await prisma.bookmark.findMany({
        where: {
          userId,
          post: { status: "PUBLISHED" },
          ...(cursor && {
            OR: [
              { createdAt: { lt: cursor.date } },
              { createdAt: cursor.date, postId: { lt: cursor.id } },
            ],
          }),
        },
        orderBy: [{ createdAt: "desc" }, { postId: "desc" }],
        take: PAGE_SIZE + 1,
        select: { createdAt: true, postId: true, post: { select: publicFields } },
      });
      const page = rows.slice(0, PAGE_SIZE);
      const last = page.at(-1);
      return {
        posts: page.flatMap(({ post }) => toPublicSummary(post)),
        nextCursor:
          rows.length > PAGE_SIZE && last ? toDateCursor(last.createdAt, last.postId) : null,
      };
    },
  };
}

export type ReactionService = ReturnType<typeof createReactionService>;
