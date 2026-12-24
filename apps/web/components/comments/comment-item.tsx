"use client";

import type { Comment } from "@devproof/shared";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { CommentForm, type FormStart } from "@/components/comments/comment-form";
import { ReportDialog } from "@/components/report-dialog";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { isSending } from "@/lib/comment-cache";
import { useAddComment, useDeleteComment, useEditComment } from "@/lib/community";
import { formatDateTime } from "@/lib/format-date";
import { useLoginLink } from "@/lib/use-login-link";
import { useMe } from "@/lib/use-me";

interface CommentItemProps {
  postId: string;
  comment: Comment;
  /** The comment that a reply goes to. For a reply it is the one above it. */
  threadId: string;
  /** False when the comment above is deleted, because nobody can reply to that. */
  canReply: boolean;
  /** The replies. */
  children?: ReactNode;
}

type OpenPart = ({ kind: "reply" | "edit" } & FormStart) | { kind: "delete" | "report" } | null;

export function CommentItem({ postId, comment, threadId, canReply, children }: CommentItemProps) {
  const { data: me } = useMe();
  const [open, setOpen] = useState<OpenPart>(null);
  const add = useAddComment(postId);
  const edit = useEditComment(postId);
  const remove = useDeleteComment(postId);
  const router = useRouter();
  const loginLink = useLoginLink();
  const { id, author, body } = comment;

  if (!author) {
    return (
      <li className="border-t py-6">
        <p className="text-muted-foreground italic">Comment deleted</p>
        {children}
      </li>
    );
  }

  const isOwn = me?.username === author.username;
  const close = () => setOpen(null);
  /** Runs for logged in users. A visitor goes to the login page first. */
  const openPart = (part: OpenPart) => (me ? setOpen(part) : router.push(loginLink));

  function sendReply(text: string) {
    if (!me) return;
    close();
    add.mutate(
      { body: text, parentId: threadId, author: me },
      { onError: (error) => setOpen({ kind: "reply", text, error: error.message }) },
    );
  }

  function sendEdit(text: string) {
    close();
    edit.mutate(
      { id, body: text },
      { onError: (error) => setOpen({ kind: "edit", text, error: error.message }) },
    );
  }

  const forName = <span className="sr-only"> the comment by {author.displayName}</span>;

  return (
    <li className="border-t py-6">
      <div className="flex items-start gap-3">
        <Avatar name={author.displayName} src={author.avatarUrl ?? undefined} />
        <p className="min-w-0 leading-snug">
          <Link
            href={`/authors/${author.username}`}
            className="font-heading text-[1rem] font-bold break-words underline-offset-4 hover:text-primary hover:underline"
          >
            {author.displayName}
          </Link>
          <span className="block text-sm text-muted-foreground">
            {isSending(comment) ? (
              "Sending"
            ) : (
              <time dateTime={comment.createdAt}>{formatDateTime(comment.createdAt)}</time>
            )}
            {comment.isEdited && ", edited"}
          </span>
        </p>
      </div>

      {open?.kind === "edit" ? (
        <div className="mt-3">
          <CommentForm
            label="Edit your comment"
            submitLabel="Save"
            start={open}
            autoFocus
            onSubmit={sendEdit}
            onCancel={close}
          />
        </div>
      ) : (
        // React writes it as text, so tags inside a comment are only letters on the page.
        <p className="mt-3 break-words whitespace-pre-line">{body}</p>
      )}

      {!isSending(comment) && open?.kind !== "edit" && (
        <div className="mt-1 -ml-3 flex flex-wrap">
          {canReply && (
            <ActionButton onClick={() => openPart({ kind: "reply", text: "", error: "" })}>
              Reply<span className="sr-only"> to {author.displayName}</span>
            </ActionButton>
          )}
          {isOwn && (
            <ActionButton onClick={() => setOpen({ kind: "edit", text: body, error: "" })}>
              Edit{forName}
            </ActionButton>
          )}
          {(isOwn || me?.role === "ADMIN") && (
            <ActionButton onClick={() => setOpen({ kind: "delete" })}>Delete{forName}</ActionButton>
          )}
          {!isOwn && (
            <ActionButton onClick={() => openPart({ kind: "report" })}>
              Report{forName}
            </ActionButton>
          )}
        </div>
      )}

      {open?.kind === "reply" && (
        <div className="mt-3">
          <CommentForm
            label={`Reply to ${author.displayName}`}
            submitLabel="Send reply"
            start={open}
            autoFocus
            onSubmit={sendReply}
            onCancel={close}
          />
        </div>
      )}
      {open?.kind === "report" && (
        <ReportDialog target={{ commentId: id }} what="comment" onClose={close} />
      )}
      <Dialog open={open?.kind === "delete"} onOpenChange={(isOpen) => !isOpen && close()}>
        <DialogContent title="Delete this comment?" description="You cannot undo this.">
          <div className="flex flex-wrap justify-end gap-2">
            <DialogClose render={<Button variant="ghost" />}>Keep it</DialogClose>
            <Button
              variant="destructive"
              onClick={() => {
                close();
                remove.mutate(id, { onError: (error) => toast.error(error.message) });
              }}
            >
              Delete comment
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      {children}
    </li>
  );
}

function ActionButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <Button
      variant="ghost"
      className="px-3 text-sm font-medium text-muted-foreground"
      onClick={onClick}
    >
      {children}
    </Button>
  );
}
