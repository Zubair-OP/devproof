import type { PostCheck, PublicPost, PublicPostSummary, SnippetState } from "@devproof/shared";
import type { Prisma } from "../../generated/prisma/client.js";

// What readers see of a post. Posts, search and bookmarks all use it, so a draft can leak nowhere.

export const publicFields = {
  id: true,
  slug: true,
  publishedAt: true,
  tags: { select: { tag: { select: { name: true } } }, orderBy: { tag: { name: "asc" } } },
  author: { select: { username: true, displayName: true, bio: true, avatarUrl: true } },
  publishedVersion: {
    select: {
      number: true,
      title: true,
      excerpt: true,
      coverImageUrl: true,
      content: true,
      createdAt: true,
      snippets: {
        select: { id: true, key: true, status: true, lastCheckedAt: true, checkEnabled: true },
        orderBy: { lastCheckedAt: "asc" },
      },
    },
  },
} as const;

type PublicRow = Prisma.PostGetPayload<{ select: typeof publicFields }>;

/**
 * One broken snippet makes the whole post Broken. The snippets come oldest check first, so the time
 * on the badge is never newer than the check of any block with that status.
 */
function toCheck(snippets: SnippetState[]): PostCheck | null {
  const broken = snippets.filter(({ status }) => status === "BROKEN");
  const working = snippets.filter(({ status }) => status === "WORKING");
  const shown = broken[0] ?? working[0] ?? snippets[0];
  if (!shown) return null;
  return {
    status: shown.status,
    checkedAt: shown.checkedAt,
    working: working.length,
    broken: broken.length,
    total: snippets.length,
  };
}

/** At 200 words a minute, code included. */
const readingMinutes = (content: string) =>
  Math.max(1, Math.round(content.split(/\s+/).filter(Boolean).length / 200));

/** Null for a post that readers cannot see. */
export function toPublic(row: PublicRow | null): PublicPost | null {
  if (!row?.publishedVersion || !row.publishedAt) return null;
  const { title, excerpt, coverImageUrl, content, number, createdAt } = row.publishedVersion;
  const snippets = row.publishedVersion.snippets.map((snippet) => ({
    id: snippet.id,
    name: snippet.key,
    status: snippet.status,
    checkedAt: snippet.lastCheckedAt?.toISOString() ?? null,
    checkEnabled: snippet.checkEnabled,
  }));
  return {
    id: row.id,
    slug: row.slug,
    title,
    excerpt,
    coverImageUrl,
    content,
    version: number,
    publishedAt: row.publishedAt.toISOString(),
    updatedAt: createdAt.toISOString(),
    tags: row.tags.map(({ tag }) => tag.name),
    author: row.author,
    readingMinutes: readingMinutes(content),
    check: toCheck(snippets),
    snippets,
  };
}

/** Only the fields that a list needs, without the content. */
export function toPublicSummary(row: PublicRow): PublicPostSummary[] {
  const post = toPublic(row);
  if (!post) return [];
  return [
    {
      slug: post.slug,
      title: post.title,
      excerpt: post.excerpt,
      publishedAt: post.publishedAt,
      updatedAt: post.updatedAt,
      tags: post.tags,
      author: post.author,
      readingMinutes: post.readingMinutes,
      check: post.check,
    },
  ];
}
