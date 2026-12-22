import { cn } from "cn";

/** A grey block that holds the place of content while it loads. */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("animate-pulse rounded-sm bg-border", className)} />;
}
