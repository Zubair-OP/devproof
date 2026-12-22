import Link from "next/link";
import { PostMeta } from "@/components/post/post-meta";
import { VerificationBadge } from "@/components/snippet/verification-badge";
import { Skeleton } from "@/components/ui/skeleton";
import { TagList } from "@/components/ui/tag";
import { postStatus, type Post } from "@/lib/sample-data";

export function PostCard({ post }: { post: Post }) {
  return (
    <article className="flex flex-col items-start border-b py-7">
      <VerificationBadge {...postStatus(post)} />
      <h2 className="mt-4 text-2xl">
        <Link href={`/posts/${post.slug}`} className="hover:text-primary">
          {post.title}
        </Link>
      </h2>
      <p className="mt-2 mb-2">{post.excerpt}</p>
      <PostMeta post={post} />
      <TagList tags={post.tags} />
    </article>
  );
}

/** Same shape as PostCard, shown while posts load. */
export function PostCardSkeleton() {
  return (
    <div role="status" aria-label="Loading post" className="border-b py-7">
      <Skeleton className="h-14 w-52" />
      <Skeleton className="mt-4 h-8 w-4/5" />
      <Skeleton className="mt-4 h-5 w-full" />
      <Skeleton className="mt-2.5 h-5 w-2/3" />
      <Skeleton className="mt-4 h-4 w-1/2" />
    </div>
  );
}
