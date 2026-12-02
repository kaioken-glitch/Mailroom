import { QueryClient } from "@tanstack/react-query";
import { ApiError } from "./api";

/** One place for every cache key, so a page, a prefetch and an optimistic update always agree. */
export const keys = {
  threads: ["threads"] as const,
  counts: ["thread-counts"] as const,
  thread: (id: string) => ["thread", id] as const,
  pending: (id: string) => ["pending-replies", id] as const,
  profile: (userId: string) => ["profile", userId] as const,
};

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Data younger than this is shown straight from memory with no request at all.
      staleTime: 45_000,
      // Keep a page's data around after you leave it, so coming back is instant.
      gcTime: 10 * 60_000,
      // Wrong ids and permission errors won't fix themselves, so only retry network or server trouble.
      retry: (count, error) => !(error instanceof ApiError && error.status >= 400 && error.status < 500) && count < 2,
    },
  },
});
