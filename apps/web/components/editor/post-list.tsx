"use client";

import type { OwnPostSummary } from "@devproof/shared";
import { cn } from "cn";
import { XIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { StartWriting } from "@/components/start-writing";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDateTime } from "@/lib/format-date";
import { createPost, postTitle, useArchivePost, useDeletePost, useMyPosts } from "@/lib/posts";
import { useMe } from "@/lib/use-me";

const STATUS_TEXT = { DRAFT: "Draft", PUBLISHED: "Published", ARCHIVED: "Archived" };

export function PostList() {
  const me = useMe();
  const isAuthor = me.data != null && me.data.role !== "READER";
  const list = useMyPosts(isAuthor);
  const [toDelete, setToDelete] = useState<OwnPostSummary | null>(null);

  if (me.data?.role === "READER") {
    return (
      <EmptyState
        title="You are not an author yet"
        message="Become an author to write and publish your own posts."
        action={<StartWriting className={cn(buttonVariants())} />}
      />
    );
  }

  if (me.isPending || (isAuthor && list.isPending)) {
    return (
      <div role="status" className="grid gap-7">
        <span className="sr-only">Loading your posts</span>
        {[1, 2, 3].map((row) => (
          <Skeleton key={row} className="h-24" />
        ))}
      </div>
    );
  }

  if (!list.data) {
    return (
      <EmptyState
        tone="error"
        title="Your posts did not load"
        message="The server did not answer. Your posts are safe."
        action={
          <Button onClick={() => void (isAuthor ? list.refetch() : me.refetch())}>Try again</Button>
        }
      />
    );
  }

  const posts = list.data.pages.flatMap((page) => page.posts);
  if (posts.length === 0) {
    return (
      <EmptyState
        title="You have no posts yet"
        message="A new post starts as a draft. Only you can see it until you publish it."
        action={<NewPostButton />}
      />
    );
  }

  return (
    <>
      <NewPostButton />
      <ul className="mt-6 border-t">
        {posts.map((post) => (
          <PostRow key={post.id} post={post} onDelete={() => setToDelete(post)} />
        ))}
      </ul>
      {list.hasNextPage && (
        <Button
          variant="outline"
          className="mt-6"
          disabled={list.isFetchingNextPage}
          onClick={() => void list.fetchNextPage()}
        >
          {list.isFetchingNextPage ? "Loading" : "Show more"}
        </Button>
      )}
      <DeleteDialog post={toDelete} onClose={() => setToDelete(null)} />
    </>
  );
}

function NewPostButton() {
  const [isCreating, setIsCreating] = useState(false);

  async function create() {
    setIsCreating(true);
    try {
      const { id } = await createPost();
      // A full page load. The beforeunload part of the editor explains why.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign(`/editor/${id}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Something went wrong.");
      setIsCreating(false);
    }
  }

  return (
    <Button disabled={isCreating} onClick={() => void create()}>
      {isCreating ? "Creating" : "New post"}
    </Button>
  );
}

function PostRow({ post, onDelete }: { post: OwnPostSummary; onDelete: () => void }) {
  const archive = useArchivePost();
  const title = postTitle(post.title);

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b py-5">
      <div className="min-w-0 flex-[1_1_20rem]">
        <h2 className="text-xl break-words">
          <a href={`/editor/${post.id}`} className="hover:text-primary">
            {title}
          </a>
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          <span className="font-heading font-semibold text-foreground">
            {STATUS_TEXT[post.status]}
          </span>
          , edited <time dateTime={post.updatedAt}>{formatDateTime(post.updatedAt)}</time>
        </p>
        {post.brokenSnippets.length > 0 && (
          <p className="mt-1 flex items-start gap-1.5 text-sm">
            <XIcon aria-hidden strokeWidth={3} className="mt-1 size-4 shrink-0 text-broken" />
            <span className="min-w-0 break-words">
              <strong className="font-heading font-semibold text-broken">Broken:</strong>{" "}
              <span className="font-mono">{post.brokenSnippets.join(", ")}</span>
            </span>
          </p>
        )}
      </div>
      <div className="-ml-3 flex flex-wrap max-sm:*:px-3 sm:ml-0">
        {post.status === "PUBLISHED" && (
          <Link href={`/posts/${post.slug}`} className={cn(buttonVariants({ variant: "ghost" }))}>
            View<span className="sr-only"> {title}</span>
          </Link>
        )}
        {post.publishedAt && (
          <a
            href={`/editor/${post.id}/history`}
            className={cn(buttonVariants({ variant: "ghost" }))}
          >
            History<span className="sr-only"> of {title}</span>
          </a>
        )}
        {post.status === "PUBLISHED" && (
          <Button
            variant="ghost"
            disabled={archive.isPending}
            onClick={() =>
              archive.mutate(post.id, {
                onSuccess: () => toast.success("Archived. Readers cannot see this post now."),
                onError: (error) => toast.error(error.message),
              })
            }
          >
            Archive<span className="sr-only"> {title}</span>
          </Button>
        )}
        <Button variant="ghost" onClick={onDelete}>
          Delete<span className="sr-only"> {title}</span>
        </Button>
      </div>
    </li>
  );
}

function DeleteDialog({ post, onClose }: { post: OwnPostSummary | null; onClose: () => void }) {
  const remove = useDeletePost();

  return (
    <Dialog open={post !== null} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent
        title="Delete this post?"
        description={`"${postTitle(post?.title ?? "")}" and all its versions will be gone. You cannot undo this.`}
      >
        <div className="flex flex-wrap justify-end gap-2">
          <DialogClose render={<Button variant="ghost" />}>Keep it</DialogClose>
          <Button
            variant="destructive"
            disabled={remove.isPending}
            onClick={() =>
              post &&
              remove.mutate(post.id, {
                onSuccess: () => {
                  toast.success("The post is deleted.");
                  onClose();
                },
                onError: (error) => toast.error(error.message),
              })
            }
          >
            {remove.isPending ? "Deleting" : "Delete post"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
