import type { PostPage, PublicPost, PublicProfile, TagCount } from "@devproof/shared";
import { publicEnv } from "@/lib/env";
import { searchLink, type SearchFilters } from "@/lib/search-link";

// Reads public data for pages that are rendered on the server. It sends no login, so the answer is
// the same for everyone and can be cached.

/** Seconds. A change shows after this time. Clearing the cache on publish comes in Phase 9. */
const CACHE_TIME = 60;

/** Gives null when it does not exist. Every other problem throws and shows the error page. */
async function read<T>(
  path: string,
  cache: RequestInit = { next: { revalidate: CACHE_TIME } },
): Promise<T | null> {
  const response = await fetch(`${publicEnv.apiUrl}/api/v1${path}`, cache);
  // The API answers 400 for a name or cursor that can never exist.
  if (response.status === 404 || response.status === 400) return null;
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
export const searchPosts = (filters: SearchFilters, cursor?: string) =>
  read<PostPage>(searchLink(filters, cursor), { cache: "no-store" });

export const getTags = async () =>
  ((await read<{ tags: TagCount[] }>("/tags"))?.tags ?? []).map(({ name }) => name);
