import type { PublicPost } from "@devproof/shared";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Comments } from "@/components/comments/comments";
import { HighlightedCode } from "@/components/post/highlighted-code";
import { PostActions } from "@/components/post/post-actions";
import { PostMeta } from "@/components/post/post-meta";
import { renderMarkdown } from "@/components/post/render-markdown";
import { ViewTracker } from "@/components/post/view-tracker";
import { VerificationBadge } from "@/components/snippet/verification-badge";
import { Avatar } from "@/components/ui/avatar";
import { TagList } from "@/components/ui/tag";
import { checkSummary } from "@/lib/check-summary";
import { publicEnv } from "@/lib/env";
import type { Heading } from "@/lib/headings";
import { pageMetadata, SITE_NAME } from "@/lib/page-metadata";
import { getPost } from "@/lib/public-api";

// No page is built in advance. The first visit renders it, and Next.js keeps the HTML after that.
export const generateStaticParams = () => [];

async function loadPost({ params }: PageProps<"/posts/[slug]">): Promise<PublicPost> {
  const post = await getPost((await params).slug);
  if (!post) notFound();
  return post;
}

/** The excerpt is optional, but every page needs its own description. */
const describe = (post: PublicPost) =>
  post.excerpt ?? `${post.title}. A developer tutorial by ${post.author.displayName}.`;

export async function generateMetadata(props: PageProps<"/posts/[slug]">): Promise<Metadata> {
  const post = await loadPost(props);
  return pageMetadata({
    title: post.title,
    description: describe(post),
    path: `/posts/${post.slug}`,
    image: post.coverImageUrl,
    article: { ...post, author: `${publicEnv.siteUrl}/authors/${post.author.username}` },
  });
}

export default async function PostPage(props: PageProps<"/posts/[slug]">) {
  const post = await loadPost(props);
  const { body, headings } = renderMarkdown(post.content, HighlightedCode, post.snippets);

  return (
    <article>
      <StructuredData post={post} />
      <header className="border-b py-8 lg:py-11">
        {post.check && (
          <div className="mb-5 flex flex-wrap items-center gap-x-5 gap-y-3">
            <VerificationBadge {...post.check} />
            <p className="font-heading text-[1rem] font-medium">{checkSummary(post.check)}</p>
          </div>
        )}
        <h1 className="max-w-3xl text-3xl break-words lg:text-4xl">{post.title}</h1>
        {post.excerpt && <p className="mt-4 max-w-prose text-lg">{post.excerpt}</p>}
        <div className="mt-3">
          <PostMeta post={post} />
          <TagList tags={post.tags} />
        </div>
        <div className="mt-3 -mb-3">
          <PostActions postId={post.id} />
        </div>
      </header>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-x-16 gap-y-8 pt-8 lg:grid-cols-[minmax(0,44rem)_1fr]">
        {headings.length > 0 && <Contents headings={headings} />}
        <div>
          {post.coverImageUrl && (
            <Image
              src={post.coverImageUrl}
              alt={`Cover of ${post.title}`}
              width={1408}
              height={792}
              sizes="(min-width: 1024px) 704px, 100vw"
              preload
              className="mb-8 aspect-video w-full rounded-sm border object-cover"
            />
          )}
          <ViewTracker postId={post.id} author={post.author.username}>
            {body}
          </ViewTracker>
          <div className="mt-10">
            <PostActions postId={post.id} canReport />
          </div>
          <AuthorBox author={post.author} />
          <Comments postId={post.id} />
        </div>
      </div>
    </article>
  );
}

function AuthorBox({ author }: { author: PublicPost["author"] }) {
  return (
    <section
      aria-label="About the author"
      className="mt-6 flex max-w-prose items-start gap-4 border-t-3 border-foreground pt-6"
    >
      <Avatar name={author.displayName} src={author.avatarUrl ?? undefined} />
      <div className="min-w-0">
        <Link
          href={`/authors/${author.username}`}
          className="font-heading text-[1.125rem] leading-tight font-bold underline-offset-4 hover:text-primary hover:underline"
        >
          {author.displayName}
        </Link>
        {author.bio && <p className="mt-1 break-words whitespace-pre-line">{author.bio}</p>}
      </div>
    </section>
  );
}

/** Above the text on small screens, beside it on large ones. */
function Contents({ headings }: { headings: Heading[] }) {
  return (
    <nav aria-label="On this page" className="lg:order-last">
      <div className="lg:sticky lg:top-6 lg:max-h-[calc(100dvh-3rem)] lg:overflow-y-auto">
        <p className="font-heading text-[1rem] font-bold">On this page</p>
        <ul className="mt-1">
          {headings
            .filter(({ level }) => level <= 3)
            .map(({ id, text, level }) => (
              <li key={id} className={level === 3 ? "pl-4" : undefined}>
                <a
                  href={`#${id}`}
                  className="block py-1.5 text-sm break-words text-muted-foreground underline-offset-4 hover:text-primary hover:underline"
                >
                  {text}
                </a>
              </li>
            ))}
        </ul>
      </div>
    </nav>
  );
}

/** Tells search engines what this page is. See https://schema.org/BlogPosting */
function StructuredData({ post }: { post: PublicPost }) {
  const url = `${publicEnv.siteUrl}/posts/${post.slug}`;
  const data = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: describe(post),
    url,
    mainEntityOfPage: url,
    datePublished: post.publishedAt,
    dateModified: post.updatedAt,
    keywords: post.tags,
    ...(post.coverImageUrl && { image: post.coverImageUrl }),
    author: {
      "@type": "Person",
      name: post.author.displayName,
      url: `${publicEnv.siteUrl}/authors/${post.author.username}`,
    },
    publisher: { "@type": "Organization", name: SITE_NAME, url: publicEnv.siteUrl },
  };
  // Without the replace, a title with "</script>" could end this tag and start its own script.
  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
