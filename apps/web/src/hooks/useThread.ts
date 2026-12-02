import { useCallback, useEffect, useRef } from "react";
import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "../lib/api";
import { keys } from "../lib/queryClient";
import { toMsg, toTicket, type ApiMessage, type ApiThread } from "../lib/threads";
import type { Msg, Status, Ticket } from "../mocks/data";
import type { ThreadsResponse } from "./useThreads";

export interface ThreadResponse {
  thread: ApiThread;
  messages: ApiMessage[];
}

export const threadOptions = (id: string) =>
  queryOptions({
    queryKey: keys.thread(id),
    queryFn: () => apiFetch<ThreadResponse>(`/api/threads/${id}`),
  });

type SettableStatus = Exclude<Status, "update">;

/** One conversation, all through the API: load, mark read, resolve/reopen, send a reply. */
export function useThread(id: string, undoSeconds: 0 | 5 | 10 | 30) {
  const qc = useQueryClient();
  const thread = useQuery(threadOptions(id));
  // Replies you just sent live in the cache too, so they are still there if you leave and come back.
  const pendingQuery = useQuery({
    queryKey: keys.pending(id),
    queryFn: () => [] as Msg[],
    staleTime: Infinity,
    gcTime: 30 * 60_000,
  });
  const data = thread.data;

  const state: "loading" | "ready" | "missing" | "failed" = data
    ? "ready"
    : thread.isError
      ? (thread.error as { status?: number }).status === 404
        ? "missing"
        : "failed"
      : "loading";

  const markedRead = useRef(false);
  useEffect(() => {
    if (!data || markedRead.current) return;
    markedRead.current = true;
    void apiFetch(`/api/threads/${id}/read`, { method: "POST" }).catch(() => undefined);
  }, [data, id]);

  // Resolve / reopen: the screen changes straight away and rolls back if the server says no.
  const { mutateAsync: patchStatus } = useMutation({
    mutationFn: (status: SettableStatus) =>
      apiFetch<{ thread: ApiThread }>(`/api/threads/${id}`, { method: "PATCH", body: JSON.stringify({ status }) }),
    onMutate: async (status) => {
      await Promise.all([qc.cancelQueries({ queryKey: keys.thread(id) }), qc.cancelQueries({ queryKey: keys.threads })]);
      const before = {
        thread: qc.getQueryData<ThreadResponse>(keys.thread(id)),
        list: qc.getQueryData<ThreadsResponse>(keys.threads),
      };
      const patch = (t: ApiThread): ApiThread => ({ ...t, status, awaiting: status === "resolved" ? null : t.awaiting });
      qc.setQueryData<ThreadResponse>(keys.thread(id), (d) => d && { ...d, thread: patch(d.thread) });
      qc.setQueryData<ThreadsResponse>(keys.threads, (d) => d && { ...d, threads: d.threads.map((t) => (t.id === id ? patch(t) : t)) });
      return before;
    },
    onError: (_err, _status, before) => {
      if (before?.thread) qc.setQueryData(keys.thread(id), before.thread);
      if (before?.list) qc.setQueryData(keys.threads, before.list);
    },
    onSuccess: (res) => {
      qc.setQueryData<ThreadResponse>(keys.thread(id), (d) => d && { ...d, thread: res.thread });
    },
    onSettled: () => {
      // The badge numbers come from the server, so let them catch up.
      void qc.invalidateQueries({ queryKey: keys.threads });
      void qc.invalidateQueries({ queryKey: keys.counts });
    },
  });
  const setStatus = useCallback((status: SettableStatus) => patchStatus(status).then(() => undefined), [patchStatus]);

  const sendReply = useCallback(
    async (text: string) => {
      const optimistic: Msg = { id: crypto.randomUUID(), from: "you", text, at: "Just now" };
      qc.setQueryData<Msg[]>(keys.pending(id), (p = []) => [...p, optimistic]);
      try {
        await apiFetch("/api/emails/reply", {
          method: "POST",
          body: JSON.stringify({ threadId: id, body: text, undoSeconds, idempotencyKey: optimistic.id }),
        });
        // The reply is held for the undo window, then sent; check back once it should have landed.
        window.setTimeout(() => {
          void (async () => {
            await qc.invalidateQueries({ queryKey: keys.thread(id), refetchType: "all" });
            void qc.invalidateQueries({ queryKey: keys.threads });
            void qc.invalidateQueries({ queryKey: keys.counts });
          })();
        }, undoSeconds * 1000 + 3000);
      } catch (e) {
        qc.setQueryData<Msg[]>(keys.pending(id), (p = []) => p.filter((m) => m.id !== optimistic.id));
        throw e;
      }
    },
    [id, undoSeconds, qc],
  );

  const server = data?.messages ?? [];
  // Once the server shows a sent reply, the local copy is dropped from view.
  const pending = (pendingQuery.data ?? []).filter(
    (m) => !server.some((r) => r.direction === "outbound" && r.bodyText.trim() === m.text.trim()),
  );
  const messages: Msg[] = [...server.map(toMsg), ...pending];
  const ticket: Ticket | null = data ? toTicket(data.thread) : null;

  // While the conversation loads, the list already knows who it is from and what it is about.
  const fromList = !data ? qc.getQueryData<ThreadsResponse>(keys.threads)?.threads.find((t) => t.id === id) : undefined;
  const previewTicket: Ticket | null = fromList ? toTicket(fromList) : null;

  return {
    ticket,
    previewTicket,
    messages,
    lastMessageAt: data?.thread.lastMessageAt ?? null,
    state,
    setStatus,
    sendReply,
  };
}
