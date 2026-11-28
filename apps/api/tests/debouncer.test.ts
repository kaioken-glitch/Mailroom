import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AmbiguousError, Debouncer, type DebounceEvent, type DebouncerOptions } from "../src/modules/outbound/debouncer";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

function setup(overrides: Partial<DebouncerOptions<string>> = {}) {
  const sent: string[] = [];
  const events: DebounceEvent[] = [];
  const execute = (payload: string) => {
    sent.push(payload);
    return Promise.resolve();
  };
  const d = new Debouncer<string>({
    windows: { REPLY: 1000 },
    execute,
    onEvent: (e) => events.push(e),
    ...overrides,
  });
  return { d, sent, events };
}

describe("Debouncer", () => {
  it("first request owns the window and duplicates are discarded on success", async () => {
    const { d, sent, events } = setup();
    expect(d.submit("t1", "REPLY", "A").status).toBe("owner");
    expect(d.submit("t1", "REPLY", "A").status).toBe("absorbed");
    expect(d.submit("t1", "REPLY", "A").status).toBe("absorbed");

    await vi.advanceTimersByTimeAsync(1000);

    expect(sent).toEqual(["A"]);
    expect(events.at(-1)).toMatchObject({ type: "resolved", absorbed: 2 });
    expect(d.snapshot()).toHaveLength(0);
  });

  it("promotes the next valid duplicate when the owner fails", async () => {
    let calls = 0;
    const sent: string[] = [];
    const { d, events } = setup({
      execute: (p) => {
        calls += 1;
        sent.push(p);
        return calls === 1 ? Promise.reject(new Error("smtp down")) : Promise.resolve();
      },
    });
    d.submit("t1", "REPLY", "A");
    d.submit("t1", "REPLY", "B");

    await vi.advanceTimersByTimeAsync(1000);
    expect(events.map((e) => e.type)).toContain("promoted");

    await vi.advanceTimersByTimeAsync(1000);
    expect(sent).toEqual(["A", "B"]);
    expect(events.at(-1)?.type).toBe("resolved");
  });

  it("skips invalid duplicates and ends as a terminal failure", async () => {
    const { d, events } = setup({
      execute: () => Promise.reject(new Error("boom")),
      validate: (p) => p !== "stale",
    });
    d.submit("t1", "REPLY", "A");
    d.submit("t1", "REPLY", "stale");

    await vi.advanceTimersByTimeAsync(1000);

    expect(events.at(-1)).toMatchObject({ type: "failed" });
    expect(events.at(-1)?.reason).toContain("no valid duplicates");
    expect(d.snapshot()).toHaveLength(0);
  });

  it("does not retry when the outcome is ambiguous", async () => {
    const sent: string[] = [];
    const { d, events } = setup({
      execute: (p) => {
        sent.push(p);
        return Promise.reject(new AmbiguousError("timeout after send"));
      },
    });
    d.submit("t1", "REPLY", "A");
    d.submit("t1", "REPLY", "B");

    await vi.advanceTimersByTimeAsync(5000);

    expect(sent).toEqual(["A"]);
    expect(events.at(-1)).toMatchObject({ type: "failed" });
  });

  it("cancel stops a pending request before it runs", async () => {
    const { d, sent } = setup();
    d.submit("t1", "REPLY", "A");
    expect(d.cancel("t1", "REPLY")).toBe(true);
    expect(d.cancel("t1", "REPLY")).toBe(false);

    await vi.advanceTimersByTimeAsync(2000);
    expect(sent).toEqual([]);
  });

  it("caps the buffer to resist floods", () => {
    const { d, events } = setup({ maxBuffer: 2 });
    d.submit("t1", "REPLY", "A");
    d.submit("t1", "REPLY", "A");
    d.submit("t1", "REPLY", "A");
    expect(d.submit("t1", "REPLY", "A").status).toBe("rejected");
    expect(events.some((e) => e.type === "overflow")).toBe(true);
  });

  it("keeps different keys independent", async () => {
    const { d, sent } = setup();
    expect(d.submit("t1", "REPLY", "A").status).toBe("owner");
    expect(d.submit("t2", "REPLY", "B").status).toBe("owner");

    await vi.advanceTimersByTimeAsync(1000);
    expect(sent.sort()).toEqual(["A", "B"]);
  });
});

describe("Debouncer discards and drain", () => {
  it("reports absorbed duplicates as discarded once the owner succeeds", async () => {
    const discarded: { payloads: string[]; reason: string }[] = [];
    const { d } = setup({ onDiscard: (payloads, reason) => void discarded.push({ payloads, reason }) });
    d.submit("t1", "REPLY", "A");
    d.submit("t1", "REPLY", "B");
    d.submit("t1", "REPLY", "C");

    await vi.advanceTimersByTimeAsync(1000);

    expect(discarded).toEqual([{ payloads: ["B", "C"], reason: "resolved" }]);
  });

  it("includes the owner in the discard list when cancelled", async () => {
    const discarded: string[][] = [];
    const { d } = setup({ onDiscard: (payloads) => void discarded.push(payloads) });
    d.submit("t1", "REPLY", "A");
    d.submit("t1", "REPLY", "B");
    d.cancel("t1", "REPLY");

    await vi.advanceTimersByTimeAsync(0);
    expect(discarded).toEqual([["A", "B"]]);
  });

  it("drain runs waiting jobs immediately", async () => {
    const { d, sent } = setup({ windows: { REPLY: 60_000 } });
    d.submit("t1", "REPLY", "A");
    d.submit("t2", "REPLY", "B");

    await d.drain();

    expect(sent.sort()).toEqual(["A", "B"]);
    expect(d.snapshot()).toHaveLength(0);
  });
});