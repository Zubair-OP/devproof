import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { publicEnv } from "@/lib/env";
import { getPosts } from "@/lib/public-api";

/** A limit, so one request can never read forever. It is enough for 2,000 posts. */
const PAGES_MAX = 100;

/** All posts, and the tags and authors that have posts. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Made on request, because the build must work without the API.
  await connection();

  // Address to the date of its last change. Posts come newest first, so the first date wins.
  const pages = new Map<string, string | undefined>([["/", undefined]]);
  const add = (path: string, date: string) => {
    if (!pages.has(path)) pages.set(path, date);
  };

  let cursor: string | null = "";
  for (let count = 0; cursor !== null && count < PAGES_MAX; count++) {
    const page = await getPosts({ cursor });
    for (const post of page?.posts ?? []) {
      add(`/posts/${post.slug}`, post.updatedAt);
      add(`/authors/${post.author.username}`, post.publishedAt);
      for (const tag of post.tags) add(`/tags/${tag}`, post.publishedAt);
    }
    cursor = page?.nextCursor ?? null;
  }

  return [...pages].map(([path, lastModified]) => ({
    url: `${publicEnv.siteUrl}${path === "/" ? "" : path}`,
    lastModified,
  }));
}
