import { useState, type KeyboardEvent, type PointerEvent } from "react";

export interface Bucket {
  key: string;
  /** One value per tone, bottom to top. */
  parts: number[];
  /** Read out under the chart when this bar is picked. */
  text: string;
}

interface Props {
  buckets: Bucket[];
  /** One class per part: ok, warn, bad, restart. Colours live in admin.css. */
  tones: string[];
  legend: string[];
  startLabel: string;
  endLabel: string;
  /** Accessible summary of the whole chart. */
  label: string;
  /** Shown instead of the bars when every bucket is empty. */
  empty: string;
}

/** Dependency-free stacked bar chart. Pointer events cover mouse and touch, so you can drag a finger along it. */
export default function BarChart({ buckets, tones, legend, startLabel, endLabel, label, empty }: Props) {
  const [picked, setPicked] = useState<number | null>(null);
  const totals = buckets.map((b) => b.parts.reduce((a, c) => a + c, 0));
  const max = Math.max(...totals, 0);

  if (buckets.length === 0 || max === 0) return <p className="muted ac-empty">{empty}</p>;

  const last = buckets.length - 1;
  const clamp = (i: number) => Math.min(last, Math.max(0, i));
  const pick = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    setPicked(clamp(Math.floor(((e.clientX - box.left) / box.width) * buckets.length)));
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const at = picked ?? last;
    if (e.key === "ArrowLeft") setPicked(clamp(at - 1));
    else if (e.key === "ArrowRight") setPicked(clamp(at + 1));
    else if (e.key === "Escape") setPicked(null);
    else return;
    e.preventDefault();
  };

  return (
    <div className="ac">
      <ul className="ac-legend" aria-hidden="true">
        {legend.map((name, i) => (
          <li key={name}><span className={`ac-key ${tones[i]}`} />{name}</li>
        ))}
      </ul>
      <div className="ac-plot">
        <span className="ac-peak" aria-hidden="true">{max}</span>
        <div
          className="ac-bars"
          role="img"
          tabIndex={0}
          aria-label={`${label} Use the left and right arrow keys to read each bar.`}
          onPointerMove={pick}
          onPointerDown={pick}
          onPointerLeave={() => setPicked(null)}
          onKeyDown={onKey}
          onBlur={() => setPicked(null)}
        >
          {buckets.map((b, i) => (
            <span key={b.key} className={`ac-col ${picked === i ? "picked" : ""}`}>
              {b.parts.map((v, p) =>
                v > 0 ? <span key={p} className={`ac-seg ${tones[p]}`} style={{ height: `${(v / max) * 100}%` }} /> : null,
              )}
            </span>
          ))}
        </div>
      </div>
      <div className="ac-axis" aria-hidden="true">
        <span>{startLabel}</span>
        <span>{endLabel}</span>
      </div>
      <p className="ac-readout muted" aria-live="polite">{buckets[picked ?? last].text}</p>
    </div>
  );
}
