import type { CreateReportInput } from "@devproof/shared";
import { AppError } from "../../lib/app-error.js";
import type { Prisma } from "../../lib/prisma.js";

export function createReportService(prisma: Prisma) {
  return {
    /** A second report of the same thing by the same user changes nothing. */
    async create(reporterId: string, input: CreateReportInput): Promise<void> {
      const { postId, commentId, reason, note } = input;
      const isPublished = { status: "PUBLISHED" } as const;
      // Only what readers can see. So nobody can use this route to find out if a draft exists.
      const found = commentId
        ? await prisma.comment.count({
            where: { id: commentId, deletedAt: null, post: isPublished },
          })
        : await prisma.post.count({ where: { id: postId, ...isPublished } });
      if (!found) throw new AppError(404, "NOT_FOUND", "This does not exist.");

      await prisma.report.createMany({
        data: { reporterId, postId, commentId, reason, note: note || null },
        skipDuplicates: true,
      });
    },
  };
}

export type ReportService = ReturnType<typeof createReportService>;
