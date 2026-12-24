export interface SearchFilters {
  q: string;
  tag: string;
  workingOnly: boolean;
}

/** The address of a search. The API route has the same query. */
export function searchLink({ q, tag, workingOnly }: SearchFilters, cursor?: string): string {
  const query = new URLSearchParams({ q });
  if (tag) query.set("tag", tag);
  if (workingOnly) query.set("working", "1");
  if (cursor) query.set("cursor", cursor);
  return `/search?${query}`;
}
