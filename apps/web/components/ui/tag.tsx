import Link from "next/link";

export function TagList({ tags }: { tags: string[] }) {
  if (tags.length === 0) return null;

  return (
    <ul aria-label="Tags" className="flex flex-wrap gap-x-4">
      {tags.map((tag) => (
        <li key={tag}>
          <Link
            href={`/tags/${tag}`}
            className="flex min-h-8 items-center font-mono text-sm text-muted-foreground underline-offset-4 hover:text-primary hover:underline"
          >
            {tag}
          </Link>
        </li>
      ))}
    </ul>
  );
}
