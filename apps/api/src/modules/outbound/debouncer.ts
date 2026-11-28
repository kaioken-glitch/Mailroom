export type DebounceEventType =
  | "opened"
  | "absorbed"
  | "overflow"
  | "promoted"
  | "resolved"
  | "failed"
  | "cancelled";

export type DiscardReason = "resolved" | "failed" | "cancelled";

export interface DebounceEvent {
  type: DebounceEventType;
  key: string;
  label: string;
  /** Duplicates currently buffered (on resolved or failed: how many were discarded). */
  absorbed: number;
  attempt: number;
  source?: string;
  reason?: string;
  at: number;
}

/** Throw this when the outcome is unknown (for example a timeout after the request was sent). */
export class AmbiguousError extends Error {
  constructor(message = "Outcome unknown") {
    super(message);
    this.name = "AmbiguousError";
  }
}

interface Job<T> {
  payload: T;
  source?: string;
}

interface Slot<T> {
  key: string;
  label: string;
  owner: Job<T>;
  buffer: Job<T>[];
  timer: ReturnType<typeof setTimeout> | undefined;
  state: "waiting" | "running" | "promoting";
  attempt: number;
  windowMs: number;
  windowEndsAt: number;
  lastDuplicateAt: number;
}

export interface DebouncerOptions<T> {
  /** Window length in ms per label. */
  windows?: Record<string, number>;
  defaultWindowMs?: number;
  /** Cap on absorbed duplicates per key, a guard against floods. */
  maxBuffer?: number;
  execute: (payload: T, ctx: { key: string; label: string; attempt: number }) => Promise<void>;
  /** Re-checked before a buffered duplicate is promoted. */
  validate?: (payload: T) => boolean | Promise<boolean>;
  /** Jobs that will never run: buffered duplicates, plus the owner when the key was cancelled. */
  onDiscard?: (payloads: T[], reason: DiscardReason) => void | Promise<void>;
  onEvent?: (event: DebounceEvent) => void;
}

export type SubmitStatus = "owner" | "absorbed" | "rejected";

export interface SubmitResult {
  status: SubmitStatus;
  key: string;
  absorbed: number;
  windowEndsAt: number;
}

export interface SlotView {
  key: string;
  label: string;
  phase: "tracking" | "concurrent" | "absorbing" | "running";
  absorbed: number;
  attempt: number;
  windowEndsAt: number;
}

export class Debouncer<T> {
  private slots = new Map<string, Slot<T>>();
  private inflight = new Set<Promise<void>>();

  constructor(private opts: DebouncerOptions<T>) {}

  /** Identity is (id, label). The first call owns the window, later matches are absorbed. */
  submit(id: string, label: string, payload: T, extra: { source?: string; windowMs?: number } = {}): SubmitResult {
    const key = `${id}:${label}`;
    const slot = this.slots.get(key);

    if (!slot) {
      const windowMs = extra.windowMs ?? this.opts.windows?.[label] ?? this.opts.defaultWindowMs ?? 2000;
      const created: Slot<T> = {
        key,
        label,
        owner: { payload, source: extra.source },
        buffer: [],
        timer: undefined,
        state: "waiting",
        attempt: 1,
        windowMs,
        windowEndsAt: Date.now() + windowMs,
        lastDuplicateAt: 0,
      };
      created.timer = setTimeout(() => this.start(created), windowMs);
      this.slots.set(key, created);
      this.emit("opened", created, extra.source);
      return { status: "owner", key, absorbed: 0, windowEndsAt: created.windowEndsAt };
    }

    if (slot.buffer.length >= (this.opts.maxBuffer ?? 50)) {
      this.emit("overflow", slot, extra.source);
      return { status: "rejected", key, absorbed: slot.buffer.length, windowEndsAt: slot.windowEndsAt };
    }

    slot.buffer.push({ payload, source: extra.source });
    slot.lastDuplicateAt = Date.now();
    this.emit("absorbed", slot, extra.source);
    return { status: "absorbed", key, absorbed: slot.buffer.length, windowEndsAt: slot.windowEndsAt };
  }

  /** Cancels a pending request (Undo send). Too late once it has started running. */
  cancel(id: string, label: string): boolean {
    const slot = this.slots.get(`${id}:${label}`);
    if (!slot || slot.state !== "waiting") return false;
    clearTimeout(slot.timer);
    this.finish(slot, "cancelled");
    return true;
  }

  /** Live view of open windows, for the admin panel. */
  snapshot(now = Date.now()): SlotView[] {
    return [...this.slots.values()].map((s) => ({
      key: s.key,
      label: s.label,
      phase:
        s.state !== "waiting"
          ? "running"
          : s.buffer.length === 0
            ? "tracking"
            : now - s.lastDuplicateAt < 500
              ? "concurrent"
              : "absorbing",
      absorbed: s.buffer.length,
      attempt: s.attempt,
      windowEndsAt: s.windowEndsAt,
    }));
  }

  /** Runs everything that is still waiting right now and resolves when the queue is empty. Use on shutdown. */
  async drain(maxRounds = 20): Promise<void> {
    for (let round = 0; round < maxRounds; round++) {
      for (const s of this.slots.values()) {
        if (s.state === "waiting") {
          clearTimeout(s.timer);
          s.timer = undefined;
          this.start(s);
        }
      }
      if (this.inflight.size === 0) return;
      await Promise.allSettled([...this.inflight]);
    }
  }

  /** Drops all pending work without running it. */
  shutdown(): void {
    for (const s of this.slots.values()) clearTimeout(s.timer);
    this.slots.clear();
  }

  private start(slot: Slot<T>): void {
    const p: Promise<void> = this.run(slot)
      .catch(() => undefined)
      .finally(() => {
        this.inflight.delete(p);
      });
    this.inflight.add(p);
  }

  private async run(slot: Slot<T>): Promise<void> {
    slot.state = "running";
    slot.timer = undefined;
    try {
      await this.opts.execute(slot.owner.payload, { key: slot.key, label: slot.label, attempt: slot.attempt });
    } catch (err) {
      if (err instanceof AmbiguousError) {
        this.finish(slot, "failed", "ambiguous outcome, not retried");
        return;
      }
      await this.promote(slot, err instanceof Error ? err.message : "failed");
      return;
    }
    this.finish(slot, "resolved");
  }

  private async promote(slot: Slot<T>, reason: string): Promise<void> {
    slot.state = "promoting";
    for (;;) {
      const next = slot.buffer.shift();
      if (!next) break;

      let valid = true;
      if (this.opts.validate) {
        try {
          valid = await this.opts.validate(next.payload);
        } catch {
          valid = false;
        }
      }
      if (!valid) continue;

      slot.owner = next;
      slot.attempt += 1;
      slot.state = "waiting";
      slot.windowEndsAt = Date.now() + slot.windowMs;
      slot.timer = setTimeout(() => this.start(slot), slot.windowMs);
      this.emit("promoted", slot, next.source, reason);
      return;
    }
    this.finish(slot, "failed", `${reason}; no valid duplicates left`);
  }

  private finish(slot: Slot<T>, type: DiscardReason, reason?: string): void {
    const discarded = slot.buffer.map((j) => j.payload);
    if (type === "cancelled") discarded.unshift(slot.owner.payload);
    this.emit(type, slot, slot.owner.source, reason);
    this.slots.delete(slot.key);

    const cb = this.opts.onDiscard;
    if (cb && discarded.length > 0) {
      void Promise.resolve()
        .then(() => cb(discarded, type))
        .catch(() => undefined);
    }
  }

  private emit(type: DebounceEventType, slot: Slot<T>, source?: string, reason?: string): void {
    try {
      this.opts.onEvent?.({
        type,
        key: slot.key,
        label: slot.label,
        absorbed: slot.buffer.length,
        attempt: slot.attempt,
        source,
        reason,
        at: Date.now(),
      });
    } catch {
      /* a broken listener must never break the queue */
    }
  }
}