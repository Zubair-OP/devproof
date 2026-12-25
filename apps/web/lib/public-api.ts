import type { ApiErrorBody, PostPage, PublicPost, PublicProfile, TagCount } from "@devproof/shared";
import { publicEnv } from "@/lib/env";
import { visitorHeaders } from "@/lib/website-secret";
import { searchLink, type SearchFilters } from "@/lib/search-link";

// Reads public data for pages that are rendered on the server. It sends no login, so the answer is
// the same for everyone and can be cached.

/** The API clears everything with this tag after a change. See app/api/revalidate/route.ts */
export const PUBLIC_TAG = "public";
/** Seconds. Only matters when the message of the API got lost. */
const CACHE_TIME = 60;

/** The visitor did something too often. The message is written for them. */
export class TooManyRequests extends Error {}

/** Gives null when it does not exist. Every other problem throws and shows the error page. */
async function read<T>(
  path: string,
  cache: RequestInit = { next: { revalidate: CACHE_TIME, tags: [PUBLIC_TAG] } },
): Promise<T | null> {
  const response = await fetch(`${publicEnv.apiUrl}/api/v1${path}`, cache);
  // The API answers 400 for a name or cursor that can never exist.
  if (response.status === 404 || response.status === 400) return null;
  if (response.status === 429) {
    throw new TooManyRequests(((await response.json()) as ApiErrorBody).error.message);
  }
  if (!response.ok) throw new Error(`The API answered ${response.status} for ${path}`);
  return (await response.json()) as T;
}

export function getPosts(filters: { tag?: string; author?: string; cursor?: string } = {}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) if (value) query.set(key, value);
  return read<PostPage>(`/posts?${query}`);
}

export const getPost = async (slug: string) =>
  (await read<{ post: PublicPost }>(`/posts/${encodeURIComponent(slug)}`))?.post ?? null;

export const getProfile = async (username: string) =>
  (await read<{ profile: PublicProfile }>(`/profiles/${encodeURIComponent(username)}`))?.profile ??
  null;

/** Not cached. Visitors can write anything here, and every new search would fill the cache. */
export const searchPosts = async (filters: SearchFilters, cursor?: string) =>
  read<PostPage>(searchLink(filters, cursor), {
    cache: "no-store",
    headers: await visitorHeaders(),
  });

export const getTags = async () =>
  ((await read<{ tags: TagCount[] }>("/tags"))?.tags ?? []).map(({ name }) => name);
