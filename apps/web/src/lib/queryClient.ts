import { QueryClient } from "@tanstack/react-query";

/**
 * One shared cache for the whole app. Data counts as fresh for 30 seconds (the same cadence the
 * old polling used), so prefetching on hover does nothing if the data was just loaded. A failed
 * request is retried once, and a signed-out user's cache is cleared in AuthProvider.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: true,
    },
  },
});

/** Query keys in one place, so the lists, badges and profile invalidate the same entries everywhere. */
export const keys = {
  profile: (id: string) => ["profile", id] as const,
  threads: ["threads"] as const,
  counts: ["counts"] as const,
};