import type { Comment, CommentPage, CreateCommentInput } from "@devproof/shared";
import type { Prisma as PrismaTypes } from "../../generated/prisma/client.js";
import { AppError } from "../../lib/app-error.js";
import { toDateCursor, type DateCursor } from "../../lib/cursor.js";
import type { Prisma } from "../../lib/prisma.js";

const PAGE_SIZE = 20;
/** A thread is sent in one piece, so it needs an end. */
const REPLIES_MAX = 100;

const commentFields = {
  id: true,
  body: true,
  deletedAt: true,
  createdAt: true,
  updatedAt: true,
  author: { select: { username: true, displayName: true, avatarUrl: true } },
} as const;

type CommentRow = PrismaTypes.CommentGetPayload<{ select: typeof commentFields }>;

const toComment = (row: CommentRow): Comment => ({
  id: row.id,
  body: row.body,
  author: row.deletedAt ? null : row.author,
  createdAt: row.createdAt.toISOString(),
  isEdited: !row.deletedAt && row.updatedAt > row.createdAt,
});

const commentNotFound = () =>
  new AppError(404, "COMMENT_NOT_FOUND", "This comment does not exist.");

/** Until the transaction ends, nobody else can delete this thread or add a reply to it. */
const lockThread = (tx: PrismaTypes.TransactionClient, id: string) =>
  tx.$queryRaw`SELECT id FROM "Comment" WHERE id = ${id}::uuid FOR UPDATE`;

export function createCommentService(prisma: Prisma) {
  return {
    /** For the requireOwner middleware. Null for a deleted comment, so nobody can change it. */
    async findOwnerId(id: string): Promise<string | null> {
      const comment = await prisma.comment.findUnique({
        where: { id, deletedAt: null },
        select: { authorId: true },
      });
      return comment?.authorId ?? null;
    },

    async list(postId: string, cursor?: DateCursor): Promise<CommentPage> {
      const [rows, total] = await Promise.all([
        prisma.comment.findMany({
          where: {
            postId,
            parentId: null,
            ...(cursor && {
              OR: [
                { createdAt: { lt: cursor.date } },
                { createdAt: cursor.date, id: { lt: cursor.id } },
              ],
            }),
          },
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          take: PAGE_SIZE + 1,
          select: {
            ...commentFields,
            replies: { select: commentFields, orderBy: [{ createdAt: "asc" }, { id: "asc" }] },
          },
        }),
        prisma.comment.count({ where: { postId, deletedAt: null } }),
      ]);
      const page = rows.slice(0, PAGE_SIZE);
      const last = page.at(-1);
      return {
        threads: page.map((row) => ({ ...toComment(row), replies: row.replies.map(toComment) })),
        total,
        nextCursor: rows.length > PAGE_SIZE && last ? toDateCursor(last.createdAt, last.id) : null,
      };
    },

    async create(postId: string, authorId: string, input: CreateCommentInput): Promise<Comment> {
      const { body, parentId } = input;
      const row = await prisma.$transaction(async (tx) => {
        if (parentId) {
          await lockThread(tx, parentId);
          const parent = await tx.comment.findUnique({
            where: { id: parentId, postId, deletedAt: null },
            select: { parentId: true, _count: { select: { replies: true } } },
          });
          if (!parent) throw commentNotFound();
          if (parent.parentId) {
            throw new AppError(400, "REPLY_TO_REPLY", "Reply to the first comment instead.");
          }
          if (parent._count.replies >= REPLIES_MAX) {
            throw new AppError(409, "THREAD_FULL", "This thread is full. Start a new comment.");
          }
        }
        // The same moment in both, so a new comment does not look edited.
        const now = new Date();
        return tx.comment.create({
          data: { postId, authorId, parentId, body, createdAt: now, updatedAt: now },
          select: commentFields,
        });
      });
      return toComment(row);
    },

    async update(id: string, body: string): Promise<Comment> {
      const { count } = await prisma.comment.updateMany({
        where: { id, deletedAt: null },
        data: { body },
      });
      const row =
        count && (await prisma.comment.findUnique({ where: { id }, select: commentFields }));
      if (!row) throw commentNotFound();
      return toComment(row);
    },

    /** A comment with replies stays as an empty row, so the replies keep their place. */
    async remove(id: string): Promise<void> {
      await prisma.$transaction(async (tx) => {
        const comment = await tx.comment.findUnique({ where: { id }, select: { parentId: true } });
        if (!comment) return;
        const threadId = comment.parentId ?? id;
        await lockThread(tx, threadId);

        const replies = await tx.comment.count({ where: { parentId: id } });
        if (replies > 0) {
          await tx.comment.update({ where: { id }, data: { body: "", deletedAt: new Date() } });
          return;
        }
        await tx.comment.deleteMany({ where: { id } });
        // The last reply is gone, so a deleted comment above it has no reason to stay.
        await tx.comment.deleteMany({
          where: { id: threadId, deletedAt: { not: null }, replies: { none: {} } },
        });
      });
    },
  };
}

export type CommentService = ReturnType<typeof createCommentService>;
