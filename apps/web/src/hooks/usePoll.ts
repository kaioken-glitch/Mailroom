import { useEffect, useRef, useState } from "react";

interface PollState<T> {
  data: T | null;
  /** True when the latest attempt failed. Old data stays on screen. */
  failed: boolean;
  updatedAt: number | null;
}

/** Runs `load` now and then every `intervalMs`, pausing while the tab is hidden. */
export function usePoll<T>(load: () => Promise<T>, intervalMs: number): PollState<T> {
  const [state, setState] = useState<PollState<T>>({ data: null, failed: false, updatedAt: null });
  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
  });

  useEffect(() => {
    let live = true;
    let busy = false;
    let timer: number | undefined;

    const tick = async () => {
      if (busy) return;
      busy = true;
      if (document.visibilityState === "visible") {
        try {
          const data = await loadRef.current();
          if (live) setState({ data, failed: false, updatedAt: Date.now() });
        } catch {
          if (live) setState((s) => ({ ...s, failed: true }));
        }
      }
      busy = false;
      if (live) timer = window.setTimeout(() => void tick(), intervalMs);
    };

    // Catch up straight away when the person comes back to the tab.
    const onVisible = () => {
      if (document.visibilityState !== "visible" || busy) return;
      window.clearTimeout(timer);
      void tick();
    };

    void tick();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      live = false;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [intervalMs]);

  return state;
}
