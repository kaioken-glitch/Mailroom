import { useCallback } from "react";
import { apiFetch } from "../lib/api";
import { toTicket, type ApiCounts, type ApiThread } from "../lib/threads";
import { usePoll } from "./usePoll";

const REFRESH_MS = 30_000;

export function useThreads() {
  const load = useCallback(() => apiFetch<ApiThread[] | { threads: ApiThread[] }>("/api/threads"), []);
  const { data, failed } = usePoll(load, REFRESH_MS);
  const raw = Array.isArray(data) ? data : (data?.threads ?? []);
  const tickets = raw.flatMap((t) => toTicket(t) ?? []);
  return { tickets, loading: data === null && !failed, failed };
}

export function useThreadCounts() {
  const load = useCallback(() => apiFetch<ApiCounts>("/api/threads/counts"), []);
  const { data } = usePoll(load, REFRESH_MS);
  return data;
}