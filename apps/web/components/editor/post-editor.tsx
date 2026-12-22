"use client";

import { cn } from "cn";
import Link from "next/link";
import { EditorScreen } from "@/components/editor/editor-screen";
import { Button, buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api";
import { useDraft } from "@/lib/posts";

/** Loads the draft, then opens the editor with it. */
export function PostEditor({ id }: { id: string }) {
  const { data: post, error, isPending, refetch } = useDraft(id);

  if (post) return <EditorScreen initialPost={post} />;

  return (
    <main id="main" tabIndex={-1} className="mx-auto w-full max-w-page px-5 py-14 outline-none">
      {isPending ? (
        <div role="status" className="grid gap-5">
          <span className="sr-only">Loading your post</span>
          <Skeleton className="h-11 w-2/3" />
          <Skeleton className="h-11" />
          <Skeleton className="h-96" />
        </div>
      ) : (
        <LoadError error={error} onRetry={() => void refetch()} />
      )}
    </main>
  );
}

/** Also used by the history page. */
export function LoadError({ error, onRetry }: { error: Error | null; onRetry: () => void }) {
  // Another author's post gives the same answer as a post that does not exist.
  const isMissing = error instanceof ApiError && [400, 403, 404].includes(error.status);
  return (
    <>
      <h1 className="sr-only">Post</h1>
      {isMissing ? (
        <EmptyState
          tone="error"
          title="This post was not found"
          message="It was deleted, or it belongs to another author."
          action={
            <Link href="/editor" className={cn(buttonVariants())}>
              Go to your posts
            </Link>
          }
        />
      ) : (
        <EmptyState
          tone="error"
          title="Your post did not load"
          message="The server did not answer. Your saved work is safe."
          action={<Button onClick={onRetry}>Try again</Button>}
        />
      )}
    </>
  );
}
