"use client";

import type {
  Comment,
  CommentPage,
  CreateReportInput,
  PostPage,
  Reactions,
} from "@devproof/shared";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import {
  addComment,
  editComment,
  newComment,
  removeComment,
  type CommentData,
} from "@/lib/comment-cache";

const BOOKMARKS_KEY = ["bookmarks"];
const reactionsKey = (postId: string) => ["reactions", postId];
const commentsKey = (postId: string) => ["comments", postId];

export function useReactions(postId: string) {
  return useQuery({
    queryKey: reactionsKey(postId),
    queryFn: async () =>
      (await api<{ reactions: Reactions }>(`/posts/${postId}/reactions`)).reactions,
  });
}

interface ReactionChange {
  kind: "like" | "bookmark";
  isOn: boolean;
}

/** Only the fields of this button, so a like and a bookmark at the same time do not mix. */
const withReaction = (now: Reactions, { kind, isOn }: ReactionChange): Reactions =>
  kind === "bookmark"
    ? { ...now, bookmarked: isOn }
    : { ...now, liked: isOn, likeCount: now.likeCount + Number(isOn) - Number(now.liked) };

/** The button changes at once and goes back when the request fails. */
export function useReact(postId: string) {
  const queryClient = useQueryClient();
  const key = reactionsKey(postId);
  const update = (change: (now: Reactions) => Reactions) =>
    queryClient.setQueryData<Reactions>(key, (now) => now && change(now));

  return useMutation({
    mutationFn: async ({ kind, isOn }: ReactionChange) =>
      (
        await api<{ reactions: Reactions }>(`/posts/${postId}/${kind}`, {
          method: isOn ? "PUT" : "DELETE",
        })
      ).reactions,
    onMutate: async (change) => {
      // An older answer that arrives now would undo the change on the screen.
      await queryClient.cancelQueries({ queryKey: key });
      update((now) => withReaction(now, change));
    },
    onError: (_error, { kind, isOn }) => update((now) => withReaction(now, { kind, isOn: !isOn })),
    onSuccess: ({ likeCount, liked, bookmarked }, { kind }) => {
      update((now) => (kind === "like" ? { ...now, likeCount, liked } : { ...now, bookmarked }));
      if (kind === "bookmark") void queryClient.invalidateQueries({ queryKey: BOOKMARKS_KEY });
    },
  });
}

export function useBookmarks() {
  return useInfiniteQuery({
    queryKey: BOOKMARKS_KEY,
    queryFn: ({ pageParam }) =>
      api<PostPage>(`/me/bookmarks${pageParam && `?cursor=${encodeURIComponent(pageParam)}`}`),
    initialPageParam: "",
    getNextPageParam: (page) => page.nextCursor,
  });
}

export function useComments(postId: string) {
  return useInfiniteQuery({
    queryKey: commentsKey(postId),
    queryFn: ({ pageParam }) =>
      api<CommentPage>(
        `/posts/${postId}/comments${pageParam && `?cursor=${encodeURIComponent(pageParam)}`}`,
      ),
    initialPageParam: "",
    getNextPageParam: (page) => page.nextCursor,
  });
}

/** `show` changes the list at once. When the request fails, the old list comes back. */
function useCommentMutation<Input>(
  postId: string,
  request: (input: Input) => Promise<unknown>,
  show: (data: CommentData, input: Input) => CommentData,
) {
  const queryClient = useQueryClient();
  const key = commentsKey(postId);

  return useMutation({
    mutationKey: key,
    mutationFn: request,
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: key });
      const before = queryClient.getQueryData<CommentData>(key);
      queryClient.setQueryData<CommentData>(key, (now) => now && show(now, input));
      return { before };
    },
    onError: (_error, _input, context) => {
      if (context?.before) queryClient.setQueryData(key, context.before);
    },
    // Then read the real list. The last change does it, so an answer cannot hide a newer change.
    onSettled: () => {
      if (queryClient.isMutating({ mutationKey: key }) === 1) {
        void queryClient.invalidateQueries({ queryKey: key });
      }
    },
  });
}

interface NewComment {
  body: string;
  parentId?: string;
  author: NonNullable<Comment["author"]>;
}
export const useAddComment = (postId: string) =>
  useCommentMutation<NewComment>(
    postId,
    ({ body, parentId }) =>
      api(`/posts/${postId}/comments`, { method: "POST", body: { body, parentId } }),
    (data, { body, parentId, author }) => addComment(data, newComment(body, author), parentId),
  );

export const useEditComment = (postId: string) =>
  useCommentMutation<{ id: string; body: string }>(
    postId,
    ({ id, body }) => api(`/comments/${id}`, { method: "PATCH", body: { body } }),
    (data, { id, body }) => editComment(data, id, body),
  );

export const useDeleteComment = (postId: string) =>
  useCommentMutation<string>(
    postId,
    (id) => api(`/comments/${id}`, { method: "DELETE" }),
    removeComment,
  );

export const useReport = () =>
  useMutation({
    mutationFn: (body: CreateReportInput) => api("/reports", { method: "POST", body }),
  });
