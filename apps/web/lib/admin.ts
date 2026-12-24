"use client";

import type {
  AdminComment,
  AdminPage,
  AdminPost,
  AdminReport,
  AdminUser,
  ReportStatus,
  UpdateUserInput,
} from "@devproof/shared";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { ME_KEY } from "@/lib/use-me";

const ADMIN_KEY = ["admin"];

interface AdminLists {
  users: AdminUser;
  posts: AdminPost;
  comments: AdminComment;
  reports: AdminReport;
}

/** One of the admin lists. Filters are the search text, or the status of reports. */
export function useAdminList<Name extends keyof AdminLists>(
  name: Name,
  filters: { q?: string; status?: ReportStatus },
) {
  return useInfiniteQuery({
    queryKey: [...ADMIN_KEY, name, filters],
    queryFn: ({ pageParam }) => {
      const query = new URLSearchParams({ ...filters, ...(pageParam && { cursor: pageParam }) });
      return api<AdminPage<AdminLists[Name]>>(`/admin/${name}?${query}`);
    },
    initialPageParam: "",
    getNextPageParam: (page) => page.nextCursor,
    // Another admin can change the lists too, so always ask again.
    staleTime: 0,
  });
}

/** One change can touch several lists. A deleted post also takes its reports and comments away. */
function useAdminAction<Input>(action: (input: Input) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: action,
    onSuccess: async () => {
      // Admins can change their own role too, and then these pages have to close.
      await queryClient.invalidateQueries({ queryKey: ME_KEY });
      await queryClient.invalidateQueries({ queryKey: ADMIN_KEY });
    },
  });
}

export const useUpdateUser = () =>
  useAdminAction(({ id, change }: { id: string; change: UpdateUserInput }) =>
    api(`/admin/users/${id}`, { method: "PATCH", body: change }),
  );

export const useUpdateReport = () =>
  useAdminAction(({ id, status }: { id: string; status: ReportStatus }) =>
    api(`/admin/reports/${id}`, { method: "PATCH", body: { status } }),
  );

export const useArchiveAnyPost = () =>
  useAdminAction((id: string) => api(`/posts/${id}/archive`, { method: "POST" }));

export const useDeleteAnyPost = () =>
  useAdminAction((id: string) => api(`/posts/${id}`, { method: "DELETE" }));

export const useDeleteAnyComment = () =>
  useAdminAction((id: string) => api(`/comments/${id}`, { method: "DELETE" }));
