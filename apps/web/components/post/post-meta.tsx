import type { PublicPostSummary } from "@devproof/shared";
import Link from "next/link";

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export function PostMeta({ post }: { post: PublicPostSummary }) {
  return (
    <p className="text-sm text-muted-foreground">
      <Link
        href={`/authors/${post.author.username}`}
        className="underline underline-offset-4 hover:text-primary"
      >
        {post.author.displayName}
      </Link>
      , <time dateTime={post.publishedAt}>{dateFormat.format(new Date(post.publishedAt))}</time>,{" "}
      {post.readingMinutes} min read
    </p>
  );
}
