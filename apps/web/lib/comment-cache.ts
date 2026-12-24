import type { Comment, CommentPage, CommentThread } from "@devproof/shared";
import type { InfiniteData } from "@tanstack/react-query";

// Each function shows a change at once, before the server has answered. They give new data and
// never touch the old, so a failed change can go back to it.

export type CommentData = InfiniteData<CommentPage, string>;

/** The start of the ID of a comment that is still being sent. */
const SENDING = "sending-";
export const isSending = (comment: Comment) => comment.id.startsWith(SENDING);

type Writer = NonNullable<Comment["author"]>;

export function newComment(body: string, { username, displayName, avatarUrl }: Writer): Comment {
  return {
    id: `${SENDING}${crypto.randomUUID()}`,
    body,
    author: { username, displayName, avatarUrl },
    createdAt: new Date().toISOString(),
    isEdited: false,
  };
}

function mapThreads(
  data: CommentData,
  totalChange: number,
  change: (threads: CommentThread[], pageIndex: number) => CommentThread[],
): CommentData {
  return {
    ...data,
    pages: data.pages.map((page, index) => ({
      ...page,
      total: page.total + totalChange,
      threads: change(page.threads, index),
    })),
  };
}

/** A new thread goes first. A reply goes last in its thread. */
export function addComment(data: CommentData, comment: Comment, parentId?: string): CommentData {
  return mapThreads(data, 1, (threads, pageIndex) => {
    if (!parentId) return pageIndex === 0 ? [{ ...comment, replies: [] }, ...threads] : threads;
    return threads.map((thread) =>
      thread.id === parentId ? { ...thread, replies: [...thread.replies, comment] } : thread,
    );
  });
}

export function editComment(data: CommentData, id: string, body: string): CommentData {
  const edit = <T extends Comment>(comment: T): T =>
    comment.id === id ? { ...comment, body, isEdited: true } : comment;
  return mapThreads(data, 0, (threads) =>
    threads.map((thread) => ({ ...edit(thread), replies: thread.replies.map(edit) })),
  );
}

/** The same rules as the API: a comment with replies stays as an empty row. */
export function removeComment(data: CommentData, id: string): CommentData {
  return mapThreads(data, -1, (threads) =>
    threads.flatMap((thread) => {
      if (thread.id === id) {
        return thread.replies.length > 0
          ? [{ ...thread, body: "", author: null, isEdited: false }]
          : [];
      }
      const replies = thread.replies.filter((reply) => reply.id !== id);
      const isEmpty = thread.author === null && replies.length === 0;
      return isEmpty ? [] : [{ ...thread, replies }];
    }),
  );
}
