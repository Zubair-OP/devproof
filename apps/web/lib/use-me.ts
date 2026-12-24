"use client";

import type { Profile, UpdateProfileInput } from "@devproof/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "@/lib/api";
import { createClient } from "@/lib/supabase/client";

export const ME_KEY = ["me"];

/** The profile of the logged in user, or null for a visitor. */
export function useMe() {
  return useQuery({
    queryKey: ME_KEY,
    queryFn: async () => {
      const { data } = await createClient().auth.getSession();
      if (!data.session) return null;
      try {
        return (await api<{ profile: Profile }>("/me")).profile;
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return null;
        throw error;
      }
    },
  });
}

function useProfileMutation<Input>(request: (input: Input) => Promise<{ profile: Profile }>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: request,
    onSuccess: ({ profile }) => queryClient.setQueryData(ME_KEY, profile),
  });
}

export const useUpdateMe = () =>
  useProfileMutation((body: UpdateProfileInput) => api("/me", { method: "PATCH", body }));

export const useBecomeAuthor = () =>
  useProfileMutation<void>(() => api("/me/become-author", { method: "POST" }));
