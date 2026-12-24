"use client";

import type {
  EditablePost,
  OwnPostSummary,
  PostVersion,
  SignedUpload,
  VersionSummary,
} from "@devproof/shared";
import { IMAGE_MAX_BYTES, IMAGE_TYPES } from "@devproof/shared";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";

const MY_POSTS_KEY = ["my-posts"];

/** Title for lists and headings, because a draft can have none. */
export const postTitle = (title: string) => title || "Untitled post";

export function useMyPosts(enabled: boolean) {
  return useInfiniteQuery({
    queryKey: MY_POSTS_KEY,
    queryFn: ({ pageParam }) =>
      api<{ posts: OwnPostSummary[]; nextCursor: string | null }>(
        `/me/posts${pageParam ? `?cursor=${pageParam}` : ""}`,
      ),
    initialPageParam: "",
    getNextPageParam: (page) => page.nextCursor,
    // The editor changes titles and dates, so always ask again.
    staleTime: 0,
    enabled,
  });
}

export const createPost = async () =>
  (await api<{ post: EditablePost }>("/posts", { method: "POST" })).post;

function usePostAction(action: (id: string) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: action,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: MY_POSTS_KEY }),
  });
}
export const useArchivePost = () =>
  usePostAction((id) => api(`/posts/${id}/archive`, { method: "POST" }));
export const useDeletePost = () => usePostAction((id) => api(`/posts/${id}`, { method: "DELETE" }));

/** The draft. It is read once, because the open editor is newer than the server after that. */
export function useDraft(id: string) {
  return useQuery({
    queryKey: ["draft", id],
    queryFn: async () => (await api<{ post: EditablePost }>(`/me/posts/${id}`)).post,
    staleTime: Infinity,
    gcTime: 0,
  });
}

export function useVersions(postId: string) {
  return useInfiniteQuery({
    queryKey: ["versions", postId],
    queryFn: ({ pageParam }) =>
      api<{ versions: VersionSummary[]; nextCursor: number | null }>(
        `/posts/${postId}/versions${pageParam ? `?cursor=${pageParam}` : ""}`,
      ),
    initialPageParam: 0,
    getNextPageParam: (page) => page.nextCursor,
  });
}

/** A version never changes, so it stays in the cache. */
export function useVersion(postId: string, number: number | null) {
  return useQuery({
    queryKey: ["version", postId, number],
    queryFn: async () =>
      (await api<{ version: PostVersion }>(`/posts/${postId}/versions/${number}`)).version,
    staleTime: Infinity,
    enabled: number !== null,
  });
}

/** Asks the API for a signed link, sends the file straight to Supabase and returns its address. */
export async function uploadImage(file: File): Promise<string> {
  // Supabase and the API check this too. Here it only saves the author a long wait.
  if (!IMAGE_TYPES.some((type) => type === file.type)) {
    throw new Error("Use a JPEG, PNG or WebP image.");
  }
  if (file.size > IMAGE_MAX_BYTES) throw new Error("Use an image of 5 MB or less.");

  const { uploadUrl, publicUrl } = await api<SignedUpload>("/uploads/sign", {
    method: "POST",
    body: { contentType: file.type, size: file.size },
  });
  const response = await fetch(uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": file.type, "Cache-Control": "max-age=31536000" },
    body: file,
  }).catch(() => null);
  if (!response?.ok) throw new Error("The image did not upload. Try again.");
  return publicUrl;
}
