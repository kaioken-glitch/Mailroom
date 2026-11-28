export type StatusEventKind = "heartbeat" | "boot" | "shutdown";

export interface StatusStore {
  record(kind: StatusEventKind, instance: string): Promise<void>;
  /** Deletes events older than the given number of days. Returns how many rows went. */
  prune(keepDays: number): Promise<number>;
}
