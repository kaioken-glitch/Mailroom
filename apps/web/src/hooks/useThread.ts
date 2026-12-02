import { useCallback, useEffect, useRef, useState } from "react";
import { apiFetch } from "../lib/api";
import { toMsg, toTicket, type ApiMessage, type ApiThread } from "../lib/threads";
import type { Msg, Status, Ticket } from "../mocks/data";

interface ThreadResponse {
  thread: ApiThread;
  messages: ApiMessage[];
}

/** One conversation, all through the API: load, mark read, resolve/reopen, send a reply. */
export function useThread(id: string, undoSeconds: 0 | 5 | 10 | 30) {
  const [data, setData] = useState<ThreadResponse | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "missing" | "failed">("loading");
  const [pending, setPending] = useState<Msg[]>([]);
  const markedRead = useRef(false);

  const refresh = useCallback(async () => {
    try {
      const res = await apiFetch<ThreadResponse>(`/api/threads/${id}`);
      setData(res);
      setState("ready");
      // Server now has the sent reply, so drop the optimistic copies.
      setPending((p) => p.filter((m) => !res.messages.some((r) => r.direction === "outbound" && r.bodyText.trim() === m.text.trim())));
    } catch (e) {
      setState((e as { status?: number }).status === 404 ? "missing" : "failed");
    }
  }, [id]);

  useEffect(() => {
    let live = true;
    apiFetch<ThreadResponse>(`/api/threads/${id}`)
      .then((res) => {
        if (!live) return;
        setData(res);
        setState("ready");
      })
      .catch((e: { status?: number }) => {
        if (live) setState(e.status === 404 ? "missing" : "failed");
      });
    return () => {
      live = false;
    };
  }, [id]);

  useEffect(() => {
    if (state !== "ready" || markedRead.current) return;
    markedRead.current = true;
    void apiFetch(`/api/threads/${id}/read`, { method: "POST" }).catch(() => undefined);
  }, [state, id]);

  const setStatus = useCallback(
    async (status: Exclude<Status, "update">) => {
      const res = await apiFetch<{ thread: ApiThread }>(`/api/threads/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setData((d) => (d ? { ...d, thread: res.thread } : d));
    },
    [id],
  );

  const sendReply = useCallback(
    async (text: string) => {
      const optimistic: Msg = { id: crypto.randomUUID(), from: "you", text, at: "Just now" };
      setPending((p) => [...p, optimistic]);
      try {
        await apiFetch("/api/emails/reply", {
          method: "POST",
          body: JSON.stringify({ threadId: id, body: text, undoSeconds, idempotencyKey: optimistic.id }),
        });
        // The reply is held for the undo window, then sent; check back once it should have landed.
        window.setTimeout(() => void refresh(), undoSeconds * 1000 + 3000);
      } catch (e) {
        setPending((p) => p.filter((m) => m.id !== optimistic.id));
        throw e;
      }
    },
    [id, undoSeconds, refresh],
  );

  const ticket: Ticket | null = data ? toTicket(data.thread) : null;
  const messages: Msg[] = [...(data?.messages ?? []).map(toMsg), ...pending];
  return { ticket, messages, lastMessageAt: data?.thread.lastMessageAt ?? null, state, setStatus, sendReply };
}
