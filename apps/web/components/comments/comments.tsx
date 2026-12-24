"use client";

import Link from "next/link";
import { useState } from "react";
import { textLink } from "@/components/auth/auth-page";
import { CommentForm, type FormStart } from "@/components/comments/comment-form";
import { CommentItem } from "@/components/comments/comment-item";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useAddComment, useComments } from "@/lib/community";
import { useLoginLink } from "@/lib/use-login-link";
import { useMe } from "@/lib/use-me";

/** Loads in the browser, because the page itself is the same for everyone and is cached. */
export function Comments({ postId }: { postId: string }) {
  const comments = useComments(postId);
  const total = comments.data?.pages[0]?.total;

  return (
    <section
      aria-labelledby="comments"
      className="mt-12 max-w-prose border-t-3 border-foreground pt-6"
    >
      <h2 id="comments" className="text-2xl">
        Comments{total !== undefined && total > 0 && ` (${total})`}
      </h2>
      <div className="mt-4">
        <NewComment postId={postId} />
      </div>
      <div className="mt-8">
        <CommentList postId={postId} />
      </div>
    </section>
  );
}

function NewComment({ postId }: { postId: string }) {
  const me = useMe();
  const add = useAddComment(postId);
  const loginLink = useLoginLink();
  // A new number starts a new form, with the text of the comment that did not send.
  const [form, setForm] = useState<FormStart & { key: number }>({ key: 0, text: "", error: "" });

  if (me.isPending) return <Skeleton className="h-44" />;
  if (!me.data) {
    if (me.isError) return null;
    return (
      <p>
        <Link href={loginLink} className={textLink}>
          Log in to comment
        </Link>
      </p>
    );
  }

  const author = me.data;
  return (
    <CommentForm
      key={form.key}
      label="Write a comment"
      submitLabel="Send comment"
      start={form}
      onSubmit={(text) =>
        add.mutate(
          { body: text, author },
          {
            onError: (error) =>
              setForm(({ key }) => ({ key: key + 1, text, error: error.message })),
          },
        )
      }
    />
  );
}

function CommentList({ postId }: { postId: string }) {
  const { data, isPending, refetch, hasNextPage, isFetchingNextPage, fetchNextPage } =
    useComments(postId);

  if (isPending) {
    return (
      <div role="status" className="grid gap-6">
        <span className="sr-only">Loading comments</span>
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
      </div>
    );
  }
  if (!data) {
    return (
      <EmptyState
        tone="error"
        title="The comments did not load"
        message="The server did not answer. The post itself is fine."
        action={<Button onClick={() => void refetch()}>Try again</Button>}
      />
    );
  }

  const threads = data.pages.flatMap((page) => page.threads);
  if (threads.length === 0) {
    return <EmptyState title="No comments yet" message="Ask a question or say what helped you." />;
  }

  return (
    <>
      <ul>
        {threads.map((thread) => (
          <CommentItem
            key={thread.id}
            postId={postId}
            comment={thread}
            threadId={thread.id}
            canReply
          >
            {thread.replies.length > 0 && (
              <ul
                aria-label="Replies"
                className="mt-4 border-l-3 pl-4 sm:pl-6 [&>li:first-child]:border-t-0 [&>li:first-child]:pt-1 [&>li:last-child]:pb-1"
              >
                {thread.replies.map((reply) => (
                  <CommentItem
                    key={reply.id}
                    postId={postId}
                    comment={reply}
                    threadId={thread.id}
                    canReply={thread.author !== null}
                  />
                ))}
              </ul>
            )}
          </CommentItem>
        ))}
      </ul>
      {hasNextPage && (
        <Button
          variant="outline"
          className="mt-2"
          disabled={isFetchingNextPage}
          onClick={() => void fetchNextPage()}
        >
          {isFetchingNextPage ? "Loading" : "Show more comments"}
        </Button>
      )}
    </>
  );
}
