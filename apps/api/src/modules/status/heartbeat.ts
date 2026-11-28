import { randomBytes } from "node:crypto";
import type { StatusStore } from "./types";

export interface HeartbeatOptions {
  store: StatusStore;
  intervalMs?: number;
  /** Keep 100 days so the 90 day window never starts inside a gap. */
  keepDays?: number;
  instance?: string;
  onError?: (err: unknown, what: string) => void;
}

export interface Heartbeat {
  /** Writes `boot`, then a heartbeat every interval. */
  start(): void;
  /** Stops the timer and writes `shutdown`. Never throws. */
  stop(): Promise<void>;
}

const PRUNE_EVERY_MS = 6 * 3_600_000;

export function createHeartbeat({
  store,
  intervalMs = 60_000,
  keepDays = 100,
  instance = randomBytes(4).toString("hex"),
  onError = () => undefined,
}: HeartbeatOptions): Heartbeat {
  let timer: ReturnType<typeof setInterval> | undefined;
  let inFlight = false;
  let lastPrune = 0;

  // A failed write must never take the API down with it.
  const safely = async (what: string, fn: () => Promise<unknown>) => {
    try {
      await fn();
    } catch (err) {
      onError(err, what);
    }
  };

  const beat = async () => {
    if (inFlight) return; // a slow write must not pile up more writes
    inFlight = true;
    try {
      await safely("heartbeat", () => store.record("heartbeat", instance));
      if (Date.now() - lastPrune >= PRUNE_EVERY_MS) {
        lastPrune = Date.now();
        await safely("prune", () => store.prune(keepDays));
      }
    } finally {
      inFlight = false;
    }
  };

  return {
    start() {
      if (timer) return;
      void safely("boot", () => store.record("boot", instance));
      timer = setInterval(() => void beat(), intervalMs);
      timer.unref(); // the heartbeat alone must not keep the process alive
    },
    async stop() {
      if (!timer) return;
      clearInterval(timer);
      timer = undefined;
      await safely("shutdown", () => store.record("shutdown", instance));
    },
  };
}
