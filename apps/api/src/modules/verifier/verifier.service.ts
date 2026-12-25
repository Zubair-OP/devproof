import {
  QUEUE_MAX,
  type CheckResultsInput,
  type CheckResultsSummary,
  type QueuedSnippet,
} from "@devproof/shared";
import type { Logger } from "pino";
import { Prisma as PrismaTypes } from "../../generated/prisma/client.js";
import type { SendEmail } from "../../lib/email.js";
import type { Prisma } from "../../lib/prisma.js";
import type { PublicCache } from "../../lib/public-cache.js";
import type { FindUserEmail } from "../../lib/user-email.js";
import { createBrokenEmail } from "./broken-email.js";
import { needsAlert, nextStatus } from "./status-rules.js";
import { createTicket, isValidTicket } from "./tickets.js";

type Report = CheckResultsInput["results"][number];

interface VerifierDependencies {
  prisma: Prisma;
  logger: Logger;
  /** Null when Resend is not set up. */
  sendEmail: SendEmail | null;
  findUserEmail: FindUserEmail;
  webOrigin: string;
  cache: PublicCache;
}

export function createVerifierService({
  prisma,
  logger,
  sendEmail,
  findUserEmail,
  webOrigin,
  cache,
}: VerifierDependencies) {
  /** Saves one result and moves the badge. Null when there was nothing to save. */
  function saveReport(runId: string, report: Report) {
    return prisma.$transaction(async (tx) => {
      // Locks the row, so the same result sent twice at the same moment is counted once.
      await tx.$queryRaw`SELECT id FROM "Snippet" WHERE id = ${report.snippetId}::uuid FOR UPDATE`;
      const snippet = await tx.snippet.findUnique({
        where: { id: report.snippetId },
        select: {
          status: true,
          checks: { where: { runId }, select: { id: true } },
          version: { select: { publishedFor: { select: { status: true } } } },
        },
      });
      if (!snippet || snippet.checks.length > 0) return null;

      const now = new Date();
      const check = await tx.checkRun.create({
        data: {
          snippetId: report.snippetId,
          runId,
          result: report.result,
          output: report.output,
          errorMessage: report.errorMessage,
          nodeVersion: report.nodeVersion,
          resolvedPackages: report.resolvedPackages ?? PrismaTypes.DbNull,
          durationMs: report.durationMs,
          createdAt: now,
        },
        select: { id: true },
      });
      const status = nextStatus(report.result);
      if (status) {
        await tx.snippet.update({
          where: { id: report.snippetId },
          data: { status, lastCheckedAt: now },
        });
      }
      // The author may have published a new version or archived the post during the run.
      const isPublic = snippet.version.publishedFor?.status === "PUBLISHED";
      return { checkId: check.id, needsAlert: isPublic && needsAlert(snippet.status, status) };
    });
  }

  async function sendAlert(send: SendEmail, checkId: string): Promise<void> {
    const check = await prisma.checkRun.findUniqueOrThrow({
      where: { id: checkId },
      select: {
        errorMessage: true,
        snippet: {
          select: {
            key: true,
            version: {
              select: { title: true, post: { select: { id: true, slug: true, authorId: true } } },
            },
          },
        },
      },
    });
    const { key, version } = check.snippet;
    await send({
      to: await findUserEmail(version.post.authorId),
      ...createBrokenEmail({
        title: version.title,
        snippetName: key,
        errorMessage: check.errorMessage,
        postUrl: `${webOrigin}/posts/${version.post.slug}`,
        editorUrl: `${webOrigin}/editor/${version.post.id}`,
      }),
      idempotencyKey: `snippet-broken/${checkId}`,
    });
    await prisma.checkRun.update({ where: { id: checkId }, data: { alertSentAt: new Date() } });
  }

  return {
    /** The snippets that readers see now, longest wait first. */
    async takeQueue(secret: string, runId: string): Promise<QueuedSnippet[]> {
      const snippets = await prisma.snippet.findMany({
        where: { checkEnabled: true, version: { publishedFor: { status: "PUBLISHED" } } },
        orderBy: [{ lastTriedAt: { sort: "asc", nulls: "first" } }, { id: "asc" }],
        take: QUEUE_MAX,
        select: { id: true, code: true, packages: true, expectedOutput: true },
      });
      // Marked now and not with the result. A snippet that crashes the whole run would otherwise
      // stay first in the queue and stop every run after it.
      await prisma.snippet.updateMany({
        where: { id: { in: snippets.map(({ id }) => id) } },
        data: { lastTriedAt: new Date() },
      });
      return snippets.map((snippet) => ({
        ...snippet,
        ticket: createTicket(secret, runId, snippet.id),
      }));
    },

    async saveResults(
      secret: string,
      { runId, results }: CheckResultsInput,
    ): Promise<CheckResultsSummary> {
      const summary = { saved: 0, ignored: 0, emailsSent: 0, emailsFailed: 0 };

      try {
        for (const report of results) {
          const { snippetId, ticket } = report;
          if (!isValidTicket(secret, runId, snippetId, ticket)) {
            logger.warn({ runId, snippetId }, "Result for a snippet that this run did not get");
            summary.ignored++;
            continue;
          }
          const saved = await saveReport(runId, report);
          if (!saved) {
            summary.ignored++;
            continue;
          }
          summary.saved++;
          if (!saved.needsAlert) continue;

          if (!sendEmail) {
            logger.warn({ snippetId }, "No email sent, because Resend is not set up");
            continue;
          }
          // The badge is already saved. An email problem must not stop the other results.
          try {
            await sendAlert(sendEmail, saved.checkId);
            summary.emailsSent++;
          } catch (error) {
            logger.error({ err: error, snippetId }, "The email about a broken snippet failed");
            summary.emailsFailed++;
          }
        }
      } finally {
        // Also when a later result failed, because the badges before it did change.
        if (summary.saved > 0) await cache.clear();
      }
      return summary;
    },
  };
}

export type VerifierService = ReturnType<typeof createVerifierService>;
