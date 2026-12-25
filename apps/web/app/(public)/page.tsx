import { parseSnippets, type PublicPostSummary } from "@devproof/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { HighlightedCode } from "@/components/post/highlighted-code";
import { PostGrid } from "@/components/post/post-grid";
import { PostMeta } from "@/components/post/post-meta";
import { VerificationBadge } from "@/components/snippet/verification-badge";
import { StartWriting } from "@/components/start-writing";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { TagList } from "@/components/ui/tag";
import { pageMetadata, SITE_NAME } from "@/lib/page-metadata";
import { getPost, getPosts } from "@/lib/public-api";
import { firstValue } from "@/lib/search-params";

export async function generateMetadata({ searchParams }: PageProps<"/">): Promise<Metadata> {
  const { cursor } = await searchParams;
  const metadata = pageMetadata({
    title: `${SITE_NAME}: coding tutorials that are tested every night`,
    description:
      "Run the code inside the post. We test it every night, so you know if a tutorial still works.",
    path: "/",
    index: !cursor,
  });
  // "absolute" leaves out the "| DevProof" that other pages get.
  return {
    ...metadata,
    title: { absolute: `${SITE_NAME}: coding tutorials that are tested every night` },
  };
}

export default async function HomePage({ searchParams }: PageProps<"/">) {
  const cursor = firstValue((await searchParams).cursor);
  const page = await getPosts({ cursor });
  if (!page) notFound();

  const [lead, ...rest] = page.posts;

  return (
    <>
      <h1 className="border-b py-6 text-lg font-medium tracking-normal text-pretty">
        Coding tutorials with code you can run in the post. We test it every night, so you know if
        it still works.
      </h1>
      {!lead && (
        <div className="py-10">
          <EmptyState
            title="No posts yet"
            message="The first post will show here."
            action={<StartWriting className={buttonVariants()} />}
          />
        </div>
      )}
      {lead && cursor && <PostGrid page={page} />}
      {lead && !cursor && (
        <PostGrid page={{ ...page, posts: rest }} lead={<LeadPost post={lead} />} />
      )}
    </>
  );
}

/** The newest post, shown with its first runnable code block. */
async function LeadPost({ post }: { post: PublicPostSummary }) {
  // Only a post with a check has runnable code.
  const full = post.check && (await getPost(post.slug));
  const snippet = full && parseSnippets(full.content).snippets[0];

  return (
    <article className="grid grid-cols-[minmax(0,1fr)] items-start gap-7 py-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-12 lg:py-11">
      <div>
        {post.check && <VerificationBadge {...post.check} />}
        <h2 className="mt-5 text-3xl first:mt-0 lg:text-4xl">
          <Link href={`/posts/${post.slug}`} className="hover:text-primary">
            {post.title}
          </Link>
        </h2>
        {post.excerpt && <p className="mt-4 text-lg">{post.excerpt}</p>}
        <div className="mt-3">
          <PostMeta post={post} />
          <TagList tags={post.tags} />
        </div>
      </div>
      {snippet && (
        <HighlightedCode code={snippet.code} language="js" label={`${snippet.name}.js`} />
      )}
    </article>
  );
}
