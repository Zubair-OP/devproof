import type { Metadata } from "next";

export const SITE_NAME = "DevProof";

interface PageMetadata {
  title: string;
  description: string;
  /** The one address of the page, such as "/tags/node". */
  path: string;
  /** False keeps the page out of search results. */
  index?: boolean;
  image?: string | null;
  /** Only for posts. */
  article?: { publishedAt: string; updatedAt: string; author: string; tags: string[] };
}

/** Title, description, canonical link and the preview that other sites show for a link. */
export function pageMetadata(page: PageMetadata): Metadata {
  const { title, description, path, index = true, image, article } = page;
  const shared = { title, description, url: path, siteName: SITE_NAME, locale: "en" };
  const images = image ? { images: [{ url: image, alt: `Cover of ${title}` }] } : {};

  return {
    title,
    description,
    alternates: { canonical: path },
    ...(!index && { robots: { index: false } }),
    openGraph: article
      ? {
          ...shared,
          ...images,
          type: "article",
          publishedTime: article.publishedAt,
          modifiedTime: article.updatedAt,
          authors: [article.author],
          tags: article.tags,
        }
      : { ...shared, ...images, type: "website" },
    twitter: {
      card: image ? "summary_large_image" : "summary",
      title,
      description,
      ...(image && { images: [image] }),
    },
  };
}
