import type { PostPage } from "@devproof/shared";
import Link from "next/link";
import type { ReactNode } from "react";
import { PostCard } from "@/components/post/post-card";
import { buttonVariants } from "@/components/ui/button";

interface PostGridProps {
  page: PostPage;
  /** Stands above the cards. */
  lead?: ReactNode;
  /** The link to the next page. Without it, the link keeps only the cursor in the address. */
  next?: { href: string; label: string };
}

/** Post cards in two columns, with a link to the next page. */
export function PostGrid({ page, lead, next }: PostGridProps) {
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
          href={next?.href ?? `?cursor=${encodeURIComponent(page.nextCursor)}`}
          className={`${buttonVariants({ variant: "outline" })} mt-8`}
        >
          {next?.label ?? "Older posts"}
        </Link>
      )}
    </>
  );
}
