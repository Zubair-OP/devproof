import type { PostPage, TagCount } from "@devproof/shared";
import { Prisma as Sql } from "../../generated/prisma/client.js";
import type { Prisma } from "../../lib/prisma.js";
import { publicFields, toPublicSummary } from "../posts/public-post.js";

const PAGE_SIZE = 20;
const TAGS_SHOWN = 100;

export interface SearchOptions {
  q: string;
  tag?: string;
  workingOnly: boolean;
  /** The rank and ID of the last post of the page before. */
  cursor?: { rank: number; id: string };
}

/**
 * The migration turns the same signs into spaces, so "next-js" finds "Next.js". A minus at the
 * start of a word stays, because it means "without this word".
 */
const cleanQuery = (q: string) => q.replace(/(?<=[^\s"])[-./_:]/g, " ");

export function createSearchService(prisma: Prisma) {
  return {
    /**
     * Best match first. It joins on publishedVersionId, so it only sees what readers see.
     * Every value goes into the query as a parameter, never as a part of the SQL text.
     */
    async search({ q, tag, workingOnly, cursor }: SearchOptions): Promise<PostPage> {
      const hasTag = Sql.sql`AND EXISTS (
        SELECT 1 FROM "PostTag" pt JOIN "Tag" t ON t.id = pt."tagId"
        WHERE pt."postId" = p.id AND t.name = ${tag})`;
      // The same rule as the Working badge: one block works and none is broken.
      const isWorking = Sql.sql`
        AND EXISTS (SELECT 1 FROM "Snippet" s WHERE s."versionId" = v.id AND s.status = 'WORKING')
        AND NOT EXISTS (SELECT 1 FROM "Snippet" s WHERE s."versionId" = v.id AND s.status = 'BROKEN')`;

      const matches = await prisma.$queryRaw<{ id: string; rank: number }[]>`
        SELECT id, rank FROM (
          SELECT p.id, ts_rank(v.search, query, 1)::float8 AS rank
          FROM websearch_to_tsquery('english', ${cleanQuery(q)}) AS query
          JOIN "PostVersion" v ON v.search @@ query
          JOIN "Post" p ON p."publishedVersionId" = v.id
          WHERE p.status = 'PUBLISHED'
          ${tag ? hasTag : Sql.empty}
          ${workingOnly ? isWorking : Sql.empty}
        ) AS found
        ${cursor ? Sql.sql`WHERE (rank, id) < (${cursor.rank}::float8, ${cursor.id}::uuid)` : Sql.empty}
        ORDER BY rank DESC, id DESC
        LIMIT ${PAGE_SIZE + 1}`;

      const page = matches.slice(0, PAGE_SIZE);
      const rows = await prisma.post.findMany({
        // The status again, because a post can be archived between the two queries.
        where: { id: { in: page.map(({ id }) => id) }, status: "PUBLISHED" },
        select: publicFields,
      });
      const byId = new Map(rows.map((row) => [row.id, row]));
      const last = page.at(-1);
      return {
        posts: page.flatMap(({ id }) => {
          const row = byId.get(id);
          return row ? toPublicSummary(row) : [];
        }),
        nextCursor: matches.length > PAGE_SIZE && last ? `${last.rank}_${last.id}` : null,
      };
    },

    /** The most used tags of published posts, in the order of the alphabet. */
    async listTags(): Promise<TagCount[]> {
      const tags = await prisma.$queryRaw<TagCount[]>`
        SELECT t.name, count(*)::int AS posts
        FROM "Tag" t
        JOIN "PostTag" pt ON pt."tagId" = t.id
        JOIN "Post" p ON p.id = pt."postId" AND p.status = 'PUBLISHED'
        GROUP BY t.id
        ORDER BY posts DESC, t.name
        LIMIT ${TAGS_SHOWN}`;
      return tags.sort((a, b) => a.name.localeCompare(b.name));
    },
  };
}

export type SearchService = ReturnType<typeof createSearchService>;
