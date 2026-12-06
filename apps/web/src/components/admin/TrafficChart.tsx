import { useMemo } from "react";
import { usePoll } from "../../hooks/usePoll";
import { apiFetch } from "../../lib/api";
import { clock } from "../../lib/statusFormat";
import BarChart, { type Bucket } from "./BarChart";

type Tag = "ok" | "reject" | "miss" | "denied" | "limited" | "probe" | "error";
interface Entry {
  at: number;
  tag: Tag;
}

const WINDOW_MIN = 30;
const MINUTE = 60_000;
// part 0 = fine, 1 = refused or missing, 2 = errors and probes
const PART: Record<Tag, number> = { ok: 0, reject: 1, miss: 1, denied: 1, limited: 1, probe: 2, error: 2 };

const loadTraffic = () => apiFetch<{ entries: Entry[] }>("/api/admin/traffic");
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function bucketize(entries: Entry[], now: number): Bucket[] {
  const end = Math.floor(now / MINUTE) * MINUTE;
  const start = end - (WINDOW_MIN - 1) * MINUTE;
  const rows = Array.from({ length: WINDOW_MIN }, () => [0, 0, 0]);
  for (const e of entries) {
    if (e.at < start || e.at >= end + MINUTE) continue;
    rows[Math.floor((e.at - start) / MINUTE)][PART[e.tag]]++;
  }
  return rows.map((parts, i) => {
    const at = start + i * MINUTE;
    const total = parts[0] + parts[1] + parts[2];
    const detail = total ? ` (${parts[0]} ok, ${parts[1]} refused, ${parts[2]} errors or probes)` : "";
    return { key: String(at), parts, text: `${clock(new Date(at).toISOString())}: ${plural(total, "request")}${detail}` };
  });
}

/** Requests per minute for the last half hour, from the same redacted feed as the terminal. */
export default function TrafficChart() {
  const { data, failed, updatedAt } = usePoll(loadTraffic, 10_000);
  const buckets = useMemo(() => (data && updatedAt ? bucketize(data.entries, updatedAt) : []), [data, updatedAt]);

  if (!data) return <p className="muted">{failed ? "Couldn't load traffic." : "Loading…"}</p>;

  const sum = (p: number) => buckets.reduce((a, b) => a + b.parts[p], 0);
  const total = sum(0) + sum(1) + sum(2);

  return (
    <div className="ad-card">
      <p className="ad-summary muted">
        {plural(total, "request")} in the last {WINDOW_MIN} minutes · {sum(1)} refused · {sum(2)} errors or probes
        {failed && " · couldn't refresh just now"}
      </p>
      <BarChart
        buckets={buckets}
        tones={["ok", "warn", "bad"]}
        legend={["OK", "Refused or missing", "Errors or probes"]}
        startLabel={`${WINDOW_MIN} min ago`}
        endLabel="Now"
        label={`Requests per minute for the last ${WINDOW_MIN} minutes. ${plural(total, "request")} in total.`}
        empty="No requests in the last 30 minutes."
      />
    </div>
  );
}
