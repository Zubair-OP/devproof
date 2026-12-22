import Link from "next/link";
import { PostCard } from "@/components/post/post-card";
import { PostMeta } from "@/components/post/post-meta";
import { CodeBlock } from "@/components/snippet/code-block";
import { VerificationBadge } from "@/components/snippet/verification-badge";
import { TagList } from "@/components/ui/tag";
import { posts, postStatus, type CodeBlockData, type Post } from "@/lib/sample-data";

export default function HomePage() {
  const [lead, ...rest] = posts;

  return (
    <>
      <h1 className="border-b py-6 text-lg font-medium tracking-normal text-pretty">
        Tutorials with code you can run in the post. Every example is tested again each night.
      </h1>
      {lead && <LeadPost post={lead} />}
      <div className="grid border-t-3 border-foreground md:grid-cols-2 md:gap-x-12">
        {rest.map((post) => (
          <PostCard key={post.slug} post={post} />
        ))}
      </div>
    </>
  );
}

/** The newest post, shown with its first code block. */
function LeadPost({ post }: { post: Post }) {
  const firstCode = post.blocks.find((block): block is CodeBlockData => block.type === "code");

  return (
    <article className="grid grid-cols-[minmax(0,1fr)] items-start gap-7 py-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-12 lg:py-11">
      <div>
        <VerificationBadge {...postStatus(post)} />
        <h2 className="mt-5 text-3xl lg:text-4xl">
          <Link href={`/posts/${post.slug}`} className="hover:text-primary">
            {post.title}
          </Link>
        </h2>
        <p className="mt-4 mb-3 text-lg">{post.excerpt}</p>
        <PostMeta post={post} />
        <TagList tags={post.tags} />
      </div>
      {firstCode && <CodeBlock block={firstCode} showBadge={false} />}
    </article>
  );
}
