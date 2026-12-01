import { useThreadCounts } from "../../hooks/useThreads";

/** Small numbers shown next to nav items, from /api/threads/counts. */
export function useCounts() {
  const c = useThreadCounts();
  return {
    needsYou: c?.needs_you ?? 0,
    open: c?.support ?? 0,
    updates: c?.update ?? 0,
  } as const;
}