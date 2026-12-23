import Link from "next/link";
import type { ReactNode } from "react";
import { PostCard } from "@/components/post/post-card";
import { buttonVariants } from "@/components/ui/button";
import type { PostPage } from "@/lib/public-api";

/** Post cards in two columns, with a link to older posts. `lead` stands above them. */
export function PostGrid({ page, lead }: { page: PostPage; lead?: ReactNode }) {
  return (
    <>
      {lead}
      <div className="grid border-t-3 border-foreground md:grid-cols-2 md:gap-x-12">
        {page.posts.map((post) => (
          <PostCard key={post.slug} post={post} />
        ))}
      </div>
      {page.nextCursor && (
        <Link
          href={`?cursor=${encodeURIComponent(page.nextCursor)}`}
          className={`${buttonVariants({ variant: "outline" })} mt-8`}
        >
          Older posts
        </Link>
      )}
    </>
  );
}
