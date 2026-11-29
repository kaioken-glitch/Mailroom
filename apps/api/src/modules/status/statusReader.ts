import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

export interface DowntimeGap {
  startedAt: string;
  endedAt: string;
  label: "outage" | "restart" | "idle";
  ongoing: boolean;
  countsAsDowntime: boolean;
  durationSeconds: number;
}

export interface DowntimeReport {
  state: string;
  lastEventAt: string | null;
  gaps: DowntimeGap[];
}

/** Read side for the admin page. Uses the secret key, so it sees the private gaps view. */
export interface StatusReader {
  downtime(limit: number): Promise<DowntimeReport>;
}

const gapRow = z.object({
  started_at: z.string(),
  ended_at: z.string(),
  label: z.enum(["outage", "restart", "idle"]),
  ongoing: z.boolean(),
  counts_as_downtime: z.boolean(),
  duration_seconds: z.coerce.number(),
});
const currentRow = z.object({ state: z.string(), last_event_at: z.string().nullable() });

export function createSupabaseStatusReader(sb: SupabaseClient): StatusReader {
  return {
    async downtime(limit) {
      const [gaps, current] = await Promise.all([
        sb.from("status_gaps").select("*").order("started_at", { ascending: false }).limit(limit),
        sb.from("status_current").select("*").maybeSingle(),
      ]);
      if (gaps.error) throw new Error(gaps.error.message);
      if (current.error) throw new Error(current.error.message);
      const now = currentRow.parse(current.data ?? { state: "unknown", last_event_at: null });
      return {
        state: now.state,
        lastEventAt: now.last_event_at,
        gaps: z.array(gapRow).parse(gaps.data).map((g) => ({
          startedAt: g.started_at,
          endedAt: g.ended_at,
          label: g.label,
          ongoing: g.ongoing,
          countsAsDowntime: g.counts_as_downtime,
          durationSeconds: g.duration_seconds,
        })),
      };
    },
  };
}
