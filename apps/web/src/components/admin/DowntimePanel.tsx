import { usePoll } from "../../hooks/usePoll";
import { apiFetch } from "../../lib/api";
import { clock, dayLabel, formatDuration, timeAgo } from "../../lib/statusFormat";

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
  const { data, failed } = usePoll(loadDowntime, 60_000);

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
