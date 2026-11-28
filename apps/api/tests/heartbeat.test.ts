import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createHeartbeat } from "../src/modules/status/heartbeat";
import type { StatusEventKind, StatusStore } from "../src/modules/status/types";

function fakeStore(opts: { failWith?: Error; slow?: boolean } = {}) {
  const events: StatusEventKind[] = [];
  const pruned: number[] = [];
  const store: StatusStore = {
    record: async (kind) => {
      if (opts.failWith) throw opts.failWith;
      if (opts.slow && kind === "heartbeat") await new Promise((r) => setTimeout(r, 5 * 60_000));
      events.push(kind);
    },
    prune: (days) => {
      pruned.push(days);
      return Promise.resolve(0);
    },
  };
  return { store, events, pruned };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("heartbeat", () => {
  it("writes boot on start and a heartbeat every minute", async () => {
    const { store, events } = fakeStore();
    const hb = createHeartbeat({ store });
    hb.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(events).toEqual(["boot"]);

    await vi.advanceTimersByTimeAsync(3 * 60_000);
    expect(events).toEqual(["boot", "heartbeat", "heartbeat", "heartbeat"]);
    await hb.stop();
  });

  it("writes shutdown on stop and then goes quiet", async () => {
    const { store, events } = fakeStore();
    const hb = createHeartbeat({ store });
    hb.start();
    await vi.advanceTimersByTimeAsync(60_000);
    await hb.stop();
    await vi.advanceTimersByTimeAsync(5 * 60_000);
    expect(events).toEqual(["boot", "heartbeat", "shutdown"]);
  });

  it("start twice does not double the timer, stop twice writes one shutdown", async () => {
    const { store, events } = fakeStore();
    const hb = createHeartbeat({ store });
    hb.start();
    hb.start();
    await vi.advanceTimersByTimeAsync(60_000);
    await hb.stop();
    await hb.stop();
    expect(events).toEqual(["boot", "heartbeat", "shutdown"]);
  });

  it("a failing database never throws, it only reports", async () => {
    const { store } = fakeStore({ failWith: new Error("db down") });
    const errors: string[] = [];
    const hb = createHeartbeat({ store, onError: (_e, what) => errors.push(what) });
    hb.start();
    await vi.advanceTimersByTimeAsync(60_000);
    await expect(hb.stop()).resolves.toBeUndefined();
    expect(errors).toEqual(["boot", "heartbeat", "shutdown"]);
  });

  it("does not stack writes while one is still in flight", async () => {
    const { store, events } = fakeStore({ slow: true });
    const hb = createHeartbeat({ store, intervalMs: 1000 });
    hb.start();
    await vi.advanceTimersByTimeAsync(10_000); // 10 ticks, but the first write is still pending
    expect(events).toEqual(["boot"]);
    await vi.advanceTimersByTimeAsync(5 * 60_000);
    expect(events.filter((e) => e === "heartbeat")).toHaveLength(1);
    await hb.stop();
  });

  it("prunes old rows on the first beat and then only every few hours", async () => {
    const { store, pruned } = fakeStore();
    const hb = createHeartbeat({ store, keepDays: 100 });
    hb.start();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(pruned).toEqual([100]);
    await vi.advanceTimersByTimeAsync(60 * 60_000);
    expect(pruned).toEqual([100]);
    await vi.advanceTimersByTimeAsync(6 * 3_600_000);
    expect(pruned).toEqual([100, 100]);
    await hb.stop();
  });
});
