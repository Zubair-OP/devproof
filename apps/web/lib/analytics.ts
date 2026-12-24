"use client";

import type { AnalyticsDays, AuthorAnalytics } from "@devproof/shared";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

export function useAnalytics(days: AnalyticsDays, enabled: boolean) {
  return useQuery({
    queryKey: ["analytics", days],
    queryFn: async () =>
      (await api<{ analytics: AuthorAnalytics }>(`/me/analytics?days=${days}`)).analytics,
    // The old numbers stay on the screen while the new ones load, so nothing jumps.
    placeholderData: keepPreviousData,
    enabled,
  });
}
