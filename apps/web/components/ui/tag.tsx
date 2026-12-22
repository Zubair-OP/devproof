/** Tag pages arrive in Phase 4. Until then a tag is plain text. */
export function TagList({ tags }: { tags: string[] }) {
  return (
    <ul aria-label="Tags" className="flex flex-wrap gap-x-4 gap-y-1">
      {tags.map((tag) => (
        <li key={tag} className="font-mono text-sm text-muted-foreground">
          {tag}
        </li>
      ))}
    </ul>
  );
}
