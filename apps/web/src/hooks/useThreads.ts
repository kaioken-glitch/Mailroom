import { queryOptions, useQuery } from "@tanstack/react-query";
import { useDeletion } from "../lib/deletion";
import { apiFetch } from "../lib/api";
import { keys } from "../lib/queryClient";
import { toTicket, type ApiCounts, type ApiThread } from "../lib/threads";

const REFRESH_MS = 30_000;

export interface ThreadsResponse {
  threads: ApiThread[];
}

// Shared with the prefetch helpers, so a hover and a page load fill the very same cache entry.
export const threadsOptions = queryOptions({
  queryKey: keys.threads,
  queryFn: () => apiFetch<ThreadsResponse>("/api/threads?limit=100"),
  refetchInterval: REFRESH_MS, // pauses on its own while the tab is hidden
});

export const countsOptions = queryOptions({
  queryKey: keys.counts,
  queryFn: () => apiFetch<ApiCounts>("/api/threads/counts"),
  refetchInterval: REFRESH_MS,
});

export function useThreads() {
  const { data, isPending, isError } = useQuery(threadsOptions);
  const { hidden } = useDeletion();
  // Mapped on every render (not cached) so the "5 min ago" labels keep moving.
  const tickets = (data?.threads ?? []).flatMap((t) => toTicket(t) ?? []).filter((t) => !hidden.has(t.id));
  // `loading` is only true when there is nothing in memory yet. Old data stays on screen while it refreshes.
  return { tickets, loading: isPending, failed: isError };
}

/** Undefined until the first response arrives. */
export function useThreadCounts() {
  return useQuery(countsOptions).data;
}
