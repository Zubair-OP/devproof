import type {
  AdminComment,
  AdminPage,
  AdminPost,
  AdminReport,
  AdminUser,
  ReportReason,
  ReportStatus,
  UpdateUserInput,
} from "@devproof/shared";
import type { Prisma as PrismaTypes } from "../../generated/prisma/client.js";
import { AppError } from "../../lib/app-error.js";
import { toDateCursor, type DateCursor } from "../../lib/cursor.js";
import type { Prisma } from "../../lib/prisma.js";

const PAGE_SIZE = 20;

const person = { select: { username: true, displayName: true } } as const;

const userFields = {
  id: true,
  username: true,
  displayName: true,
  avatarUrl: true,
  role: true,
  isBanned: true,
  createdAt: true,
  _count: {
    select: {
      posts: { where: { status: "PUBLISHED" } },
      comments: { where: { deletedAt: null } },
    },
  },
} as const;

// The title comes from the published version. The one in Post is the private draft.
const postFields = {
  id: true,
  slug: true,
  status: true,
  publishedAt: true,
  publishedVersion: { select: { title: true } },
  author: person,
} as const;

const commentFields = {
  id: true,
  body: true,
  deletedAt: true,
  createdAt: true,
  author: person,
  post: { select: postFields },
} as const;

const reportFields = {
  id: true,
  reason: true,
  note: true,
  status: true,
  createdAt: true,
  reporter: person,
  post: { select: postFields },
  comment: { select: commentFields },
} as const;

type UserRow = PrismaTypes.ProfileGetPayload<{ select: typeof userFields }>;
type PostRow = PrismaTypes.PostGetPayload<{ select: typeof postFields }>;
type CommentRow = PrismaTypes.CommentGetPayload<{ select: typeof commentFields }>;
type ReportRow = PrismaTypes.ReportGetPayload<{ select: typeof reportFields }>;

const toUser = ({ _count, createdAt, ...user }: UserRow): AdminUser => ({
  ...user,
  createdAt: createdAt.toISOString(),
  publishedPosts: _count.posts,
  comments: _count.comments,
});

const toPost = (row: PostRow): AdminPost => ({
  id: row.id,
  slug: row.slug,
  title: row.publishedVersion?.title ?? "",
  status: row.status === "PUBLISHED" ? "PUBLISHED" : "ARCHIVED",
  publishedAt: row.publishedAt?.toISOString() ?? "",
  author: row.author,
});

const toComment = (row: CommentRow): AdminComment => {
  const { slug, title, status } = toPost(row.post);
  return {
    id: row.id,
    body: row.body,
    createdAt: row.createdAt.toISOString(),
    author: row.author,
    post: { slug, title, status },
  };
};

const toReport = (row: ReportRow): AdminReport => ({
  id: row.id,
  reason: row.reason as ReportReason,
  note: row.note,
  status: row.status,
  createdAt: row.createdAt.toISOString(),
  reporter: row.reporter,
  post: row.post && toPost(row.post),
  comment: row.comment && {
    ...toComment(row.comment),
    body: row.comment.deletedAt ? null : row.comment.body,
  },
});

/**
 * Finds the text anywhere, in capital or small letters. In a LIKE search % and _ stand for any
 * text, and Prisma leaves them in, so a backslash turns them into normal letters.
 */
const contains = (text: string) =>
  ({ contains: text.replace(/[\\%_]/g, "\\$&"), mode: "insensitive" }) as const;

/** Newest first, and one row more than a page shows if there is a next page. */
const newestFirst = {
  orderBy: [{ createdAt: "desc" as const }, { id: "desc" as const }],
  take: PAGE_SIZE + 1,
};

/** Everything after the last row of the page before. */
const after = (cursor?: DateCursor) =>
  cursor
    ? [
        {
          OR: [
            { createdAt: { lt: cursor.date } },
            { createdAt: cursor.date, id: { lt: cursor.id } },
          ],
        },
      ]
    : [];

function toPage<Row extends { id: string; createdAt: Date }, Item>(
  rows: Row[],
  toItem: (row: Row) => Item,
): AdminPage<Item> {
  const page = rows.slice(0, PAGE_SIZE);
  const last = page.at(-1);
  return {
    items: page.map(toItem),
    nextCursor: rows.length > PAGE_SIZE && last ? toDateCursor(last.createdAt, last.id) : null,
  };
}

interface ListOptions {
  q: string;
  cursor?: DateCursor;
}

export function createAdminService(prisma: Prisma) {
  return {
    async listUsers({ q, cursor }: ListOptions): Promise<AdminPage<AdminUser>> {
      const rows = await prisma.profile.findMany({
        where: {
          OR: [{ username: contains(q) }, { displayName: contains(q) }],
          AND: after(cursor),
        },
        ...newestFirst,
        select: userFields,
      });
      return toPage(rows, toUser);
    },

    /** Changes the role or the ban, but there is always one admin left who can work. */
    async updateUser(id: string, change: UpdateUserInput): Promise<AdminUser> {
      return prisma.$transaction(async (tx) => {
        // Two admins could remove each other at the same moment. The second one waits here, and
        // then counts again. The order stops them from waiting for each other forever.
        await tx.$queryRaw`
          SELECT id FROM "Profile" WHERE role = 'ADMIN' OR id = ${id}::uuid ORDER BY id FOR UPDATE`;
        const user = await tx.profile.findUnique({ where: { id }, select: userFields });
        if (!user) throw new AppError(404, "USER_NOT_FOUND", "This user does not exist.");

        const next = { role: user.role, isBanned: user.isBanned, ...change };
        if ("role" in change && next.role === "ADMIN" && next.isBanned) {
          throw new AppError(
            409,
            "USER_BANNED",
            "Lift the ban before you make this user an admin.",
          );
        }
        const canWork = next.role === "ADMIN" && !next.isBanned;
        const others = await tx.profile.count({
          where: { role: "ADMIN", isBanned: false, id: { not: id } },
        });
        if (!canWork && others === 0) {
          throw new AppError(
            409,
            "LAST_ADMIN",
            "This is the last admin. Make another admin first.",
          );
        }

        const { role, isBanned } = next;
        return toUser(
          await tx.profile.update({ where: { id }, data: { role, isBanned }, select: userFields }),
        );
      });
    },

    /** Only posts that readers see or saw. A draft belongs to its author alone. */
    async listPosts({ q, cursor }: ListOptions): Promise<AdminPage<AdminPost>> {
      const rows = await prisma.post.findMany({
        where: {
          status: { in: ["PUBLISHED", "ARCHIVED"] },
          OR: [{ publishedVersion: { title: contains(q) } }, { author: { username: contains(q) } }],
          AND: after(cursor),
        },
        ...newestFirst,
        select: { ...postFields, createdAt: true },
      });
      return toPage(rows, toPost);
    },

    async listComments({ q, cursor }: ListOptions): Promise<AdminPage<AdminComment>> {
      const rows = await prisma.comment.findMany({
        where: {
          deletedAt: null,
          OR: [{ body: contains(q) }, { author: { username: contains(q) } }],
          AND: after(cursor),
        },
        ...newestFirst,
        select: commentFields,
      });
      return toPage(rows, toComment);
    },

    async listReports(status: ReportStatus, cursor?: DateCursor): Promise<AdminPage<AdminReport>> {
      const rows = await prisma.report.findMany({
        where: { status, AND: after(cursor) },
        ...newestFirst,
        select: reportFields,
      });
      return toPage(rows, toReport);
    },

    async updateReport(id: string, status: ReportStatus): Promise<void> {
      const { count } = await prisma.report.updateMany({ where: { id }, data: { status } });
      if (!count) throw new AppError(404, "REPORT_NOT_FOUND", "This report does not exist.");
    },
  };
}

export type AdminService = ReturnType<typeof createAdminService>;
