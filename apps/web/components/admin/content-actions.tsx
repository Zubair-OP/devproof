"use client";

import type { AdminPost } from "@devproof/shared";
import Link from "next/link";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { useArchiveAnyPost, useDeleteAnyComment, useDeleteAnyPost } from "@/lib/admin";

// The post list, the comment list and the reports use the same buttons.

/** The title is a link only while readers can open the post. */
export function PostTitle({ post }: { post: Pick<AdminPost, "slug" | "title" | "status"> }) {
  if (post.status === "ARCHIVED") return <>{post.title} (archived)</>;
  return (
    <Link
      href={`/posts/${post.slug}`}
      target="_blank"
      className="underline underline-offset-4 hover:text-primary"
    >
      {post.title}
    </Link>
  );
}

export function PostButtons({ post }: { post: AdminPost }) {
  const archive = useArchiveAnyPost();
  const remove = useDeleteAnyPost();

  return (
    <>
      {post.status === "PUBLISHED" && (
        <ConfirmButton
          title="Archive this post?"
          description={`Readers will not see "${post.title}" any more. The author keeps it and can publish it again.`}
          action="Archive post"
          success="Archived. The page can stay visible for a minute."
          onConfirm={() => archive.mutateAsync(post.id)}
        >
          Archive<span className="sr-only"> {post.title}</span>
        </ConfirmButton>
      )}
      <ConfirmButton
        title="Delete this post?"
        description={`"${post.title}" by ${post.author.displayName} will be gone, with all versions, comments and reports. You cannot undo this.`}
        action="Delete post"
        isDangerous
        success="The post is deleted."
        onConfirm={() => remove.mutateAsync(post.id)}
      >
        Delete<span className="sr-only"> {post.title}</span>
      </ConfirmButton>
    </>
  );
}

export function DeleteCommentButton({ id, author }: { id: string; author: string }) {
  const remove = useDeleteAnyComment();

  return (
    <ConfirmButton
      title="Delete this comment?"
      description={`The comment by ${author} will be gone. Replies to it stay. You cannot undo this.`}
      action="Delete comment"
      isDangerous
      success="The comment is deleted."
      onConfirm={() => remove.mutateAsync(id)}
    >
      Delete<span className="sr-only"> the comment by {author}</span>
    </ConfirmButton>
  );
}
