import { searchQuerySchema } from "@devproof/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PostCardSkeleton } from "@/components/post/post-card";
import { PostGrid } from "@/components/post/post-grid";
import { SearchForm } from "@/components/search/search-form";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { pageMetadata } from "@/lib/page-metadata";
import { getTags, searchPosts, TooManyRequests } from "@/lib/public-api";
import { searchLink, type SearchFilters } from "@/lib/search-link";
import { firstValue } from "@/lib/search-params";

export const metadata: Metadata = pageMetadata({
  title: "Search",
  description: "Search developer tutorials, and keep only the ones with working code.",
  path: "/search",
  // Search engines should list the posts, not every possible search for them.
  index: false,
});

export default async function SearchPage({ searchParams }: PageProps<"/search">) {
  const params = await searchParams;
  const cursor = firstValue(params.cursor);
  const filters: SearchFilters = {
    q: firstValue(params.q)?.trim() ?? "",
    tag: firstValue(params.tag) ?? "",
    workingOnly: firstValue(params.working) === "1",
  };
  const tags = await getTags();
  // A tag from the address can be missing in the list, but the form still has to show it.
  if (filters.tag && !tags.includes(filters.tag)) tags.push(filters.tag);

  return (
    <>
      <h1 className="pt-8 text-3xl lg:pt-11 lg:text-4xl">Search</h1>
      <div className="mt-6 max-w-2xl">
        <SearchForm filters={filters} tags={tags} />
      </div>
      <div className="mt-10">
        {filters.q ? (
          // A new key shows the skeleton again for every new search.
          <Suspense key={searchLink(filters, cursor)} fallback={<LoadingResults />}>
            <Results filters={filters} cursor={cursor} />
          </Suspense>
        ) : (
          <EmptyState
            title="What do you want to learn?"
            message="Write one or more words, such as a package name. Search reads the title, the excerpt and the text of every post."
          />
        )}
      </div>
    </>
  );
}

function LoadingResults() {
  return (
    <div className="grid border-t-3 border-foreground md:grid-cols-2 md:gap-x-12">
      <PostCardSkeleton />
      <PostCardSkeleton />
    </div>
  );
}

async function Results({ filters, cursor }: { filters: SearchFilters; cursor?: string }) {
  const { q, tag, workingOnly } = filters;
  const problem = searchQuerySchema.shape.q.safeParse(q).error?.issues[0]?.message;
  if (problem) return <EmptyState title="This search does not work" message={problem} />;

  // Null means that the tag or the cursor in the address can never exist.
  const page = await searchPosts(filters, cursor).catch((error: unknown) => {
    if (error instanceof TooManyRequests) return error;
    throw error;
  });
  if (page instanceof TooManyRequests) {
    return (
      <div role="status">
        <EmptyState title="Too many searches" message={page.message} />
      </div>
    );
  }
  if (!page || page.posts.length === 0) {
    const hasFilters = tag !== "" || workingOnly;
    return (
      <div role="status">
        <EmptyState
          title={`No posts found for "${q}"`}
          message="Search looks for whole words. Check the spelling, or use fewer words."
          action={
            hasFilters && (
              <Link
                href={searchLink({ q, tag: "", workingOnly: false })}
                className={buttonVariants({ variant: "outline" })}
              >
                Search without filters
              </Link>
            )
          }
        />
      </div>
    );
  }

  return (
    <section aria-label={`Posts found for "${q}"`}>
      <PostGrid
        page={page}
        next={
          page.nextCursor
            ? { href: searchLink(filters, page.nextCursor), label: "More results" }
            : undefined
        }
      />
    </section>
  );
}
