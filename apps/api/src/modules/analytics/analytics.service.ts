import {
  STOP_POINTS,
  type AnalyticsDays,
  type AuthorAnalytics,
  type RecordViewInput,
} from "@devproof/shared";
import type { Prisma } from "../../lib/prisma.js";
import { utcDay, visitorHash } from "./visitor-hash.js";

const TOP_POSTS = 5;
const BROKEN_POSTS_MAX = 20;

interface Visitor {
  ip: string;
  userAgent: string;
}

const toDay = (date: Date) => date.toISOString().slice(0, 10);

export function createAnalyticsService(prisma: Prisma, secret: string | undefined) {
  return {
    /**
     * The first call of a visitor on a day makes the row, and later calls only raise its numbers.
     * The database does both in one step, so two calls at the same moment cannot make two rows.
     */
    async recordView(postId: string, visitor: Visitor, input: RecordViewInput): Promise<void> {
      if (!secret) return;
      const day = utcDay(new Date());
      const hash = visitorHash(secret, { day, postId, ...visitor });
      await prisma.$executeRaw`
        INSERT INTO "PostView" (id, "postId", "visitorHash", day, "readSeconds", "maxScroll")
        VALUES (gen_random_uuid(), ${postId}::uuid, ${hash}, ${toDay(day)}::date,
                ${input.readSeconds}, ${input.maxScroll})
        ON CONFLICT ("postId", "visitorHash", day) DO UPDATE SET
          "readSeconds" = GREATEST("PostView"."readSeconds", EXCLUDED."readSeconds"),
          "maxScroll" = GREATEST("PostView"."maxScroll", EXCLUDED."maxScroll")`;
    },

    /** Every query here is limited to the posts of this author. */
    async getForAuthor(authorId: string, days: AnalyticsDays): Promise<AuthorAnalytics> {
      const now = new Date();
      const where = { post: { authorId }, day: { gte: utcDay(now, days - 1) } };

      const [total, byDay, byScroll, byPost, broken] = await Promise.all([
        prisma.postView.aggregate({ where, _count: true, _avg: { readSeconds: true } }),
        prisma.postView.groupBy({ by: ["day"], where, _count: true }),
        prisma.postView.groupBy({ by: ["maxScroll"], where, _count: true }),
        prisma.postView.groupBy({
          by: ["postId"],
          where,
          _count: { _all: true },
          _avg: { readSeconds: true, maxScroll: true },
          orderBy: [{ _count: { postId: "desc" } }, { postId: "asc" }],
          take: TOP_POSTS,
        }),
        prisma.post.findMany({
          where: {
            authorId,
            status: "PUBLISHED",
            publishedVersion: { snippets: { some: { status: "BROKEN" } } },
          },
          orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
          take: BROKEN_POSTS_MAX,
          select: {
            id: true,
            publishedVersion: {
              select: {
                title: true,
                snippets: {
                  where: { status: "BROKEN" },
                  select: { key: true },
                  orderBy: { key: "asc" },
                },
              },
            },
          },
        }),
      ]);

      const posts = await prisma.post.findMany({
        where: { authorId, id: { in: byPost.map(({ postId }) => postId) } },
        select: {
          id: true,
          slug: true,
          status: true,
          publishedVersion: { select: { title: true } },
        },
      });
      const viewsOn = new Map(byDay.map((row) => [toDay(row.day), row._count]));

      return {
        viewsByDay: Array.from({ length: days }, (_, index) => {
          const day = toDay(utcDay(now, days - 1 - index));
          return { day, views: viewsOn.get(day) ?? 0 };
        }),
        views: total._count,
        averageReadSeconds:
          total._avg.readSeconds === null ? null : Math.round(total._avg.readSeconds),
        stops: STOP_POINTS.map((from, index) => ({
          from,
          views: byScroll
            .filter(({ maxScroll }) => {
              const next = STOP_POINTS[index + 1] ?? Infinity;
              return maxScroll >= from && maxScroll < next;
            })
            .reduce((sum, row) => sum + row._count, 0),
        })),
        topPosts: byPost.flatMap((row) => {
          const post = posts.find(({ id }) => id === row.postId);
          if (!post) return [];
          return [
            {
              id: post.id,
              slug: post.slug,
              title: post.publishedVersion?.title ?? "",
              isPublished: post.status === "PUBLISHED",
              views: row._count._all,
              averageReadSeconds: Math.round(row._avg.readSeconds ?? 0),
              averageScroll: Math.round(row._avg.maxScroll ?? 0),
            },
          ];
        }),
        brokenPosts: broken.map(({ id, publishedVersion }) => ({
          id,
          title: publishedVersion?.title ?? "",
          snippets: publishedVersion?.snippets.map(({ key }) => key) ?? [],
        })),
      };
    },
  };
}

export type AnalyticsService = ReturnType<typeof createAnalyticsService>;
