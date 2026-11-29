import { useLayoutEffect, useRef } from "react";
import { usePoll } from "../../hooks/usePoll";
import { apiFetch } from "../../lib/api";

type Tag = "ok" | "reject" | "miss" | "denied" | "limited" | "probe" | "error";
interface Entry {
  at: number;
  method: string;
  path: string;
  status: number;
  ms: number;
  who: string;
  tag: Tag;
}

const loadTraffic = () => apiFetch<{ entries: Entry[] }>("/api/admin/traffic");
const time = (at: number) => new Date(at).toLocaleTimeString(undefined, { hour12: false });

/** The API's redacted request feed: ids and query strings masked, visitors as short anonymous tags. */
export default function TrafficTerminal() {
  const { data, failed } = usePoll(loadTraffic, 4000);
  const entries = data?.entries ?? [];
  const body = useRef<HTMLOListElement>(null);
  const stick = useRef(true);

  // Follow the newest line, unless the admin scrolled up to read.
  useLayoutEffect(() => {
    const el = body.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [data]);

  const onScroll = () => {
    const el = body.current;
    if (el) stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
  };

  return (
    <div className="term" role="region" aria-label="Live traffic, with private details masked">
      <div className="term-bar">
        <span className="term-title">mailroom-api</span>
        <span className={`term-live ${failed ? "off" : ""}`}>{failed ? "reconnecting" : data ? "live" : "connecting"}</span>
      </div>
      <ol className="term-body" ref={body} onScroll={onScroll}>
        <li className="ln prompt">$ tail -f traffic.log</li>
        {data && entries.length === 0 && <li className="ln prompt">No requests since the server started.</li>}
        {entries.map((e, i) => (
          <li key={`${e.at}-${i}`} className={`ln ${e.tag}`}>
            <time>{time(e.at)}</time>
            <b>{e.method}</b>
            <span className="path">{e.path}</span>
            <span className="st">{e.status} {e.tag}</span>
            <span className="ms">{e.ms}ms</span>
            <span className="who">#{e.who}</span>
          </li>
        ))}
        <li className="ln prompt">$ <i className="cursor" /></li>
      </ol>
      <p className="term-foot">
        IP addresses, ids and query strings are masked. The log lives in server memory and clears on restart.
      </p>
    </div>
  );
}
