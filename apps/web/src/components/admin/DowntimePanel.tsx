import { usePoll } from "../../hooks/usePoll";
import { apiFetch } from "../../lib/api";
import { useMemo } from "react";
import { clock, dayLabel, formatDuration, timeAgo } from "../../lib/statusFormat";
import BarChart, { type Bucket } from "./BarChart";

type Label = "outage" | "restart" | "idle";
interface Gap {
  startedAt: string;
  endedAt: string;
  label: Label;
  ongoing: boolean;
  countsAsDowntime: boolean;
  durationSeconds: number;
}
interface Report {
  state: string;
  lastEventAt: string | null;
  gaps: Gap[];
}

const DAYS = 30;

/** Minutes of outage and restart per day, by the day each gap started. Resting isn't downtime, so it isn't drawn. */
function byDay(gaps: Gap[], now: number): Bucket[] {
  const first = new Date(now);
  first.setHours(0, 0, 0, 0);
  first.setDate(first.getDate() - (DAYS - 1));
  const days = Array.from({ length: DAYS }, (_, i) => {
    const d = new Date(first);
    d.setDate(first.getDate() + i);
    return { d, outage: 0, restart: 0 };
  });
  for (const g of gaps) {
    if (g.label === "idle") continue;
    const i = Math.floor((new Date(g.startedAt).getTime() - first.getTime()) / 86_400_000);
    if (i < 0 || i >= DAYS) continue;
    days[i][g.label] += g.durationSeconds;
  }
  return days.map(({ d, outage, restart }) => {
    const parts = [Math.round(outage / 60), Math.round(restart / 60)];
    const bits = [outage && `${formatDuration(outage)} outage`, restart && `${formatDuration(restart)} restart`].filter(Boolean);
    return { key: d.toISOString(), parts, text: `${dayLabel(d.toISOString())}: ${bits.length ? bits.join(" · ") : "no downtime"}` };
  });
}

const loadDowntime = () => apiFetch<Report>("/api/admin/downtime");

const NAME: Record<Label, string> = { outage: "Outage", restart: "Restart", idle: "Resting" };
const CAUSE: Record<Label, string> = {
  outage: "Heartbeats stopped with no clean shutdown logged. Likely a crash, a memory limit or a platform problem.",
  restart: "Clean shutdown, then a boot. A deploy or a manual restart.",
  idle: "Clean shutdown, woke much later. The server rested while idle.",
};

function range(g: Gap): string {
  const start = `${dayLabel(g.startedAt)} ${clock(g.startedAt)}`;
  if (g.ongoing) return `${start} → ongoing`;
  const sameDay = dayLabel(g.startedAt) === dayLabel(g.endedAt);
  return `${start} → ${sameDay ? "" : `${dayLabel(g.endedAt)} `}${clock(g.endedAt)}`;
}

export default function DowntimePanel() {
  const { data, failed, updatedAt } = usePoll(loadDowntime, 60_000);
  const days = useMemo(() => (data && updatedAt ? byDay(data.gaps, updatedAt) : []), [data, updatedAt]);

  if (!data) {
    return <p className="muted">{failed ? "Couldn't load downtime detail." : "Loading…"}</p>;
  }
  const outages = data.gaps.filter((g) => g.countsAsDowntime).length;

  return (
    <div className="ad-card">
      <p className="ad-summary muted">
        Now: <strong>{data.state}</strong> · last heartbeat {timeAgo(data.lastEventAt)} · {outages}{" "}
        {outages === 1 ? "outage" : "outages"} in the last {data.gaps.length} gaps
        {failed && " · couldn't refresh just now"}
      </p>
      <BarChart
        buckets={days}
        tones={["bad", "restart"]}
        legend={["Outage minutes", "Restart minutes"]}
        startLabel={`${DAYS} days ago`}
        endLabel="Today"
        label={`Minutes of outage and restart per day for the last ${DAYS} days.`}
        empty={`No outages or restarts in the last ${DAYS} days.`}
      />
      {data.gaps.length === 0 ? (
        <p className="muted">No gaps recorded yet.</p>
      ) : (
        <ul className="ad-gaps">
          {data.gaps.map((g) => (
            <li key={g.startedAt}>
              <span className={`badge ad-label ${g.label}`}>{NAME[g.label]}</span>
              <div className="ad-gap-text">
                <strong>{range(g)}</strong>
                <span className="muted">
                  {formatDuration(g.durationSeconds)} · {g.countsAsDowntime ? "counts against uptime" : "not counted"}
                </span>
                <span className="muted ad-cause">{CAUSE[g.label]}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
