import type { SnippetCheck } from "@devproof/shared";
import { AppError } from "../../lib/app-error.js";
import type { Prisma } from "../../lib/prisma.js";

const CHECKS_SHOWN = 10;

export function createSnippetService(prisma: Prisma) {
  return {
    /** The last checks, newest first. */
    async listChecks(id: string): Promise<SnippetCheck[]> {
      const snippet = await prisma.snippet.findUnique({
        where: { id, version: { post: { status: "PUBLISHED" } } },
        select: { checks: { orderBy: { createdAt: "desc" }, take: CHECKS_SHOWN } },
      });
      if (!snippet) {
        throw new AppError(404, "SNIPPET_NOT_FOUND", "This code example does not exist.");
      }
      return snippet.checks.map((check) => ({
        id: check.id,
        result: check.result,
        checkedAt: check.createdAt.toISOString(),
        output: check.output,
        errorMessage: check.errorMessage,
        nodeVersion: check.nodeVersion,
        // The results route has checked the shape before it was saved.
        packages: (check.resolvedPackages ?? {}) as Record<string, string>,
        durationMs: check.durationMs,
      }));
    },
  };
}

export type SnippetService = ReturnType<typeof createSnippetService>;
