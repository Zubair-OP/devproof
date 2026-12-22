import { readingMinutes, type Post } from "@/lib/sample-data";

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export function PostMeta({ post }: { post: Post }) {
  return (
    <p className="text-sm text-muted-foreground">
      {post.author},{" "}
      <time dateTime={post.publishedAt}>{dateFormat.format(new Date(post.publishedAt))}</time>,{" "}
      {readingMinutes(post)} min read
    </p>
  );
}
