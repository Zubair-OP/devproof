import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PostBody } from "@/components/post/post-body";
import { PostMeta } from "@/components/post/post-meta";
import { VerificationBadge } from "@/components/snippet/verification-badge";
import { Avatar } from "@/components/ui/avatar";
import { TagList } from "@/components/ui/tag";
import { getPost, posts, postStatus, workingSummary, type Post } from "@/lib/sample-data";

export const dynamicParams = false;

export function generateStaticParams() {
  return posts.map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({ params }: PageProps<"/posts/[slug]">): Promise<Metadata> {
  const post = getPost((await params).slug);
  return post ? { title: post.title, description: post.excerpt } : {};
}

export default async function PostPage({ params }: PageProps<"/posts/[slug]">) {
  const post = getPost((await params).slug);
  if (!post) notFound();

  const summary = workingSummary(post);

  return (
    <article>
      <header className="border-b py-8 lg:py-11">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <VerificationBadge {...postStatus(post)} />
          {summary && <p className="font-heading text-[1rem] font-medium">{summary}</p>}
        </div>
        <h1 className="mt-5 max-w-3xl text-3xl lg:text-4xl">{post.title}</h1>
        <p className="mt-4 mb-3 max-w-prose text-lg">{post.excerpt}</p>
        <PostMeta post={post} />
        <TagList tags={post.tags} />
      </header>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-x-16 gap-y-8 pt-8 lg:grid-cols-[minmax(0,44rem)_1fr]">
        <Contents post={post} />
        <div>
          <PostBody blocks={post.blocks} />
          <section
            aria-label="About the author"
            className="mt-12 flex max-w-prose items-start gap-4 border-t-3 border-foreground pt-6"
          >
            <Avatar name={post.author} />
            <div>
              <p className="font-heading text-[1.125rem] leading-tight font-bold">{post.author}</p>
              <p className="mt-1">{post.authorBio}</p>
            </div>
          </section>
        </div>
      </div>
    </article>
  );
}

/** Above the text on small screens, beside it on large ones. */
function Contents({ post }: { post: Post }) {
  const headings = post.blocks.filter((block) => block.type === "heading");

  return (
    <nav aria-label="On this page" className="lg:order-last">
      <div className="lg:sticky lg:top-6">
        <p className="font-heading text-[1rem] font-bold">On this page</p>
        <ul className="mt-1">
          {headings.map((heading) => (
            <li key={heading.id}>
              <a
                href={`#${heading.id}`}
                className="block py-1.5 text-sm text-muted-foreground underline-offset-4 hover:text-primary hover:underline"
              >
                {heading.text}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}
