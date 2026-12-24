"use client";

import Link from "next/link";
import { PostCard, PostCardSkeleton } from "@/components/post/post-card";
import { Button, buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { useBookmarks } from "@/lib/community";

const gridStyles = "grid border-t-3 border-foreground md:grid-cols-2 md:gap-x-12";

export function BookmarkList() {
  const { data, isPending, refetch, hasNextPage, isFetchingNextPage, fetchNextPage } =
    useBookmarks();

  if (isPending) {
    return (
      <div className={gridStyles}>
        <PostCardSkeleton />
        <PostCardSkeleton />
      </div>
    );
  }
  if (!data) {
    return (
      <EmptyState
        tone="error"
        title="Your bookmarks did not load"
        message="The server did not answer. Your bookmarks are safe."
        action={<Button onClick={() => void refetch()}>Try again</Button>}
      />
    );
  }

  const posts = data.pages.flatMap((page) => page.posts);
  if (posts.length === 0) {
    return (
      <EmptyState
        title="No bookmarks yet"
        message="Use the Bookmark button on a post to save it here. Only you can see this list."
        action={
          <Link href="/" className={buttonVariants()}>
            Find a post
          </Link>
        }
      />
    );
  }

  return (
    <>
      <div className={gridStyles}>
        {posts.map((post) => (
          <PostCard key={post.slug} post={post} />
        ))}
      </div>
      {hasNextPage && (
        <Button
          variant="outline"
          className="mt-8"
          disabled={isFetchingNextPage}
          onClick={() => void fetchNextPage()}
        >
          {isFetchingNextPage ? "Loading" : "Show more"}
        </Button>
      )}
    </>
  );
}
