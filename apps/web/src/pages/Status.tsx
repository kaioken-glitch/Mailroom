import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Logo from "../assets/logo.svg";
import { usePoll } from "../hooks/usePoll";
import { supabase } from "../lib/supabase";
import { clock, dayLabel, formatDuration, formatPct, timeAgo, utcDayLabel } from "../lib/statusFormat";
import "../styles/status.css";

// Everything here comes from read-only database views: timestamps, counts and a plain label.
// Nothing about users, and it keeps working when the API is down.
type State = "operational" | "restarting" | "idle" | "outage" | "unknown";
type Label = "outage" | "restart" | "idle";

interface Day {
  day: string;
  observed_seconds: number;
  downtime_seconds: number;
  outages: number;
  other_incidents: number;
  uptime_pct: number | null;
}
interface Incident {
  started_at: string;
  ended_at: string;
  label: Label;
  ongoing: boolean;
  duration_seconds: number;
}
interface Snapshot {
  state: State;
  lastEventAt: string | null;
  uptime30: number | null;
  uptime90: number | null;
  days: Day[];
  incidents: Incident[];
}

async function loadStatus(): Promise<Snapshot> {
  const [current, uptime, days, incidents] = await Promise.all([
    supabase.from("status_current").select("state,last_event_at").maybeSingle(),
    supabase.from("status_uptime").select("uptime_30d,uptime_90d").maybeSingle(),
    supabase.from("status_daily").select("*").order("day"),
    supabase.from("status_incidents").select("*").limit(30),
  ]);
  const error = current.error ?? uptime.error ?? days.error ?? incidents.error;
  if (error) throw new Error(error.message);

  const now = current.data as { state: State; last_event_at: string | null } | null;
  const up = uptime.data as { uptime_30d: number | null; uptime_90d: number | null } | null;
  return {
    state: now?.state ?? "unknown",
    lastEventAt: now?.last_event_at ?? null,
    uptime30: up?.uptime_30d ?? null,
    uptime90: up?.uptime_90d ?? null,
    days: (days.data ?? []) as Day[],
    incidents: (incidents.data ?? []) as Incident[],
  };
}

const HERO: Record<State, { title: string; lede: string; tone: string }> = {
  operational: { title: "All systems operational", lede: "Mailroom is up and handling requests normally.", tone: "ok" },
  restarting: { title: "Restarting", lede: "Mailroom is restarting. It should be back in a minute.", tone: "warn" },
  idle: {
    title: "Resting",
    lede: "The server rests while nobody is using it and wakes on the next request. The first load can take up to a minute.",
    tone: "idle",
  },
  outage: { title: "Service disruption", lede: "Mailroom isn't responding right now. This page updates by itself.", tone: "bad" },
  unknown: { title: "No data yet", lede: "Status monitoring has only just started.", tone: "idle" },
};

const LABELS: Record<Label, { name: string; text: string }> = {
  outage: { name: "Outage", text: "Mailroom stopped responding." },
  restart: { name: "Restart", text: "Restarted, usually for an update." },
  idle: { name: "Resting", text: "The server rested while it wasn't in use. Not counted as downtime." },
};

const dayTone = (d: Day) => {
  if (d.observed_seconds === 0) return "none";
  if (d.downtime_seconds === 0) return "ok";
  return (d.uptime_pct ?? 0) >= 99 ? "warn" : "bad";
};

function dayText(d: Day): string {
  if (d.observed_seconds === 0) return `${utcDayLabel(d.day)}: no data`;
  const parts = [`${utcDayLabel(d.day)}: ${formatPct(d.uptime_pct)} uptime`];
  if (d.outages) parts.push(`${d.outages} ${d.outages === 1 ? "outage" : "outages"}`);
  if (d.other_incidents) parts.push(`${d.other_incidents} restart or rest`);
  return parts.join(" · ");
}

function UptimeBar({ days }: { days: Day[] }) {
  const [picked, setPicked] = useState<number | null>(null);

  // Pointer events cover mouse and touch, so you can drag a finger along the bar.
  const pick = (e: React.PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const i = Math.floor(((e.clientX - box.left) / box.width) * days.length);
    setPicked(Math.min(days.length - 1, Math.max(0, i)));
  };
  const shown = days[picked ?? days.length - 1];
  const bad = days.filter((d) => d.outages > 0).length;

  return (
    <div>
      <div
        className="st-bar-days"
        role="img"
        aria-label={`Uptime for the last ${days.length} days. ${bad} ${bad === 1 ? "day" : "days"} with an outage.`}
        onPointerMove={pick}
        onPointerDown={pick}
        onPointerLeave={() => setPicked(null)}
      >
        {days.map((d, i) => (
          <span key={d.day} className={`st-day ${dayTone(d)} ${picked === i ? "picked" : ""}`} />
        ))}
      </div>
      <div className="st-bar-axis" aria-hidden="true">
        <span>{days.length} days ago</span>
        <span>Today</span>
      </div>
      <p className="st-readout muted" aria-live="polite">{shown ? dayText(shown) : "No data yet"}</p>
    </div>
  );
}

export default function Status() {
  const { data, failed } = usePoll(loadStatus, 60_000);

  useEffect(() => {
    const before = document.title;
    document.title = "Mailroom status";
    return () => {
      document.title = before;
    };
  }, []);

  const hero = HERO[data?.state ?? "unknown"];

  return (
    <div className="st-page">
      <header className="st-top">
        <div className="st-wrap st-top-in">
          <Link to="/" className="brand st-brand">
            <img src={Logo} alt="Mailroom" />
            <span className="st-sub">Status</span>
          </Link>
          <Link to="/" className="btn btn-primary">Open Mailroom</Link>
        </div>
      </header>

      <main className="st-wrap st-main">
        {!data && !failed && <p className="muted st-state">Loading status…</p>}

        {!data && failed && (
          <section className="st-hero">
            <h1><span className="st-dot idle" aria-hidden="true" />Can't load status</h1>
            <p className="st-lede muted">We couldn't reach the status data. Try again in a minute.</p>
          </section>
        )}

        {data && (
          <>
            <section className="st-hero">
              <h1>
                <span className={`st-dot ${hero.tone}`} aria-hidden="true" />
                {hero.title}
              </h1>
              <p className="st-lede muted">{hero.lede}</p>
              {failed && <p className="st-lede muted">Couldn't refresh just now. Showing the last known status.</p>}
            </section>

            <dl className="st-stats">
              <div><dt>30-day uptime</dt><dd>{formatPct(data.uptime30)}</dd></div>
              <div><dt>90-day uptime</dt><dd>{formatPct(data.uptime90)}</dd></div>
              <div><dt>Last check-in</dt><dd className="st-small">{timeAgo(data.lastEventAt)}</dd></div>
            </dl>

            <section className="st-card" aria-labelledby="st-bar-h">
              <h2 id="st-bar-h">Last {data.days.length || 90} days</h2>
              {data.days.length > 0 ? <UptimeBar days={data.days} /> : <p className="muted">No data yet.</p>}
            </section>

            <section className="st-card" aria-labelledby="st-inc-h">
              <h2 id="st-inc-h">Past incidents</h2>
              {data.incidents.length === 0 ? (
                <p className="muted">No incidents in the last 90 days.</p>
              ) : (
                <ul className="st-incidents">
                  {data.incidents.map((i) => (
                    <li key={i.started_at}>
                      <span className={`badge st-label ${i.label}`}>{LABELS[i.label].name}</span>
                      <div className="st-inc-text">
                        <strong>{dayLabel(i.started_at)}</strong>
                        <span className="muted">
                          {clock(i.started_at)} – {i.ongoing ? "ongoing" : clock(i.ended_at)} · {formatDuration(i.duration_seconds)}
                        </span>
                        <span className="muted st-inc-note">{LABELS[i.label].text}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </main>

      <footer className="st-foot">
        <div className="st-wrap st-foot-in">
          <span>Times are in your local time. Updates every minute.</span>
        </div>
      </footer>
    </div>
  );
}
