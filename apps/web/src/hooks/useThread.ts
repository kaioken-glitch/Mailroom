import { queryOptions, useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { apiFetch } from "../lib/api";
import { queryClient } from "../lib/queryClient";
import { toMsg, toTicket, type ApiMessage, type ApiThread } from "../lib/threads";
import type { Msg, Status, Ticket } from "../mocks/data";
import { countsOptions, threadsOptions } from "./useThreads";

interface ThreadResponse {
  thread: ApiThread;
  messages: ApiMessage[];
}

const statusOf = (e: unknown) => (e as { status?: number } | null)?.status;

/**
 * One conversation as a cached query. prefetch.ts warms it on hover or press, so opening a
 * ticket usually shows it instantly. A missing ticket (404) is final and is never retried.
 */
export const threadOptions = (id: string) =>
  queryOptions({
    queryKey: ["thread", id] as const,
    queryFn: () => apiFetch<ThreadResponse>(`/api/threads/${id}`),
    staleTime: 15_000,
    retry: (count, error) => statusOf(error) !== 404 && count < 2,
  });

/** The lists and badge numbers are derived from threads, so they refresh after any change here. */
const refreshLists = () =>
  Promise.all([
    queryClient.invalidateQueries({ queryKey: threadsOptions.queryKey }),
    queryClient.invalidateQueries({ queryKey: countsOptions.queryKey }),
  ]);

/** One conversation, all through the API: load, mark read, resolve/reopen, send a reply. */
export function useThread(id: string, undoSeconds: 0 | 5 | 10 | 30) {
  const query = useQuery(threadOptions(id));
  const [pending, setPending] = useState<Msg[]>([]);
  const markedRead = useRef<string | null>(null);
  const loaded = query.isSuccess;

  useEffect(() => {
    if (!loaded || markedRead.current === id) return;
    markedRead.current = id;
    apiFetch(`/api/threads/${id}/read`, { method: "POST" })
      .then(refreshLists)
      .catch(() => undefined);
  }, [loaded, id]);

  const setStatus = useCallback(
    async (status: Exclude<Status, "update">) => {
      const res = await apiFetch<{ thread: ApiThread }>(`/api/threads/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      queryClient.setQueryData(threadOptions(id).queryKey, (d) => (d ? { ...d, thread: res.thread } : d));
      void refreshLists();
    },
    [id],
  );

  /** "Mark as safe": the server trusts this sender address from now on and clears the warning. */
  const trustSender = useCallback(async () => {
    const res = await apiFetch<{ thread: ApiThread }>(`/api/threads/${id}/trust`, { method: "POST" });
    queryClient.setQueryData(threadOptions(id).queryKey, (d) => (d ? { ...d, thread: res.thread } : d));
    // Messages carry their own flag, so reload them too.
    void queryClient.invalidateQueries({ queryKey: threadOptions(id).queryKey });
    void refreshLists();
  }, [id]);

  const sendReply = useCallback(
    async (text: string, extras: { cc?: string[]; bcc?: string[]; fromName?: string } = {}) => {
      const optimistic: Msg = { id: crypto.randomUUID(), from: "you", text, at: "Just now" };
      setPending((p) => [...p, optimistic]);
      try {
        await apiFetch("/api/emails/reply", {
          method: "POST",
          body: JSON.stringify({
            threadId: id,
            body: text,
            undoSeconds,
            idempotencyKey: optimistic.id,
            ...(extras.cc?.length ? { cc: extras.cc } : {}),
            ...(extras.bcc?.length ? { bcc: extras.bcc } : {}),
            ...(extras.fromName ? { fromName: extras.fromName } : {}),
          }),
        });
        // The reply is held for the undo window, then sent; check back once it should have landed.
        window.setTimeout(() => {
          void queryClient.invalidateQueries({ queryKey: threadOptions(id).queryKey });
          void refreshLists();
        }, undoSeconds * 1000 + 3000);
      } catch (e) {
        setPending((p) => p.filter((m) => m.id !== optimistic.id));
        throw e;
      }
    },
    [id, undoSeconds],
  );

  const server = query.data?.messages ?? [];
  // Drop an optimistic copy once the server has the same outbound message.
  const waiting = pending.filter((m) => !server.some((r) => r.direction === "outbound" && r.bodyText.trim() === m.text.trim()));

  const state = query.isPending ? "loading" : query.isError ? (statusOf(query.error) === 404 ? "missing" : "failed") : "ready";
  const ticket: Ticket | null = query.data ? toTicket(query.data.thread) : null;
  const messages: Msg[] = [...server.map(toMsg), ...waiting];
  return { ticket, messages, lastMessageAt: query.data?.thread.lastMessageAt ?? null, state, setStatus, sendReply, trustSender } as const;
}