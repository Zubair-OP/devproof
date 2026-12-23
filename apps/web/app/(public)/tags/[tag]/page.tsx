import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PostGrid } from "@/components/post/post-grid";
import { pageMetadata } from "@/lib/page-metadata";
import { getPosts } from "@/lib/public-api";
import { firstValue } from "@/lib/search-params";

/** A tag without posts is the same as a tag that does not exist. */
async function loadPage({ params, searchParams }: PageProps<"/tags/[tag]">) {
  const { tag } = await params;
  const cursor = firstValue((await searchParams).cursor);
  const page = await getPosts({ tag, cursor });
  if (!page || page.posts.length === 0) notFound();
  return { tag, cursor, page };
}

export async function generateMetadata(props: PageProps<"/tags/[tag]">): Promise<Metadata> {
  const { tag, cursor } = await loadPage(props);
  return pageMetadata({
    title: `Posts about ${tag}`,
    description: `Developer tutorials with the tag ${tag}, newest first.`,
    path: `/tags/${tag}`,
    index: !cursor,
  });
}

export default async function TagPage(props: PageProps<"/tags/[tag]">) {
  const { tag, page } = await loadPage(props);

  return (
    <>
      <h1 className="py-8 text-3xl break-words lg:py-11 lg:text-4xl">
        Posts about <span className="font-mono text-[0.85em]">{tag}</span>
      </h1>
      <PostGrid page={page} />
    </>
  );
}
