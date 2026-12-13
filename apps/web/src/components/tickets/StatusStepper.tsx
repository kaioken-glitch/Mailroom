import type { CSSProperties } from "react";
import { Check } from "lucide-react";
import type { Status } from "../../mocks/data";

const steps: { value: Status; label: string }[] = [
  { value: "open", label: "Open / Active" },
  { value: "update", label: "Update" },
  { value: "resolved", label: "Resolved" },
];

/**
 * The three stages of a conversation, joined by a line so they read as one flow
 * (connectedness): finished steps get a tick and a filled connector, the current one is tinted.
 */
export default function StatusStepper({ status, onChange }: { status: Status; onChange: (s: Status) => void }) {
  const current = steps.findIndex((s) => s.value === status);
  return (
    <ol className="flow" role="group" aria-label="Ticket status">
      {steps.map((s, i) => {
        const state = i < current ? "done" : i === current ? "current" : "todo";
        return (
          <li key={s.value} className={`flow-step is-${state}`} style={{ "--step": `var(--${s.value}-fg)`, "--step-bg": `var(--${s.value}-bg)` } as CSSProperties}>
            <button
              type="button"
              className="flow-btn"
              aria-pressed={status === s.value}
              aria-current={state === "current" ? "step" : undefined}
              onClick={() => onChange(s.value)}
            >
              <span className="flow-dot" aria-hidden>
                {state === "done" ? <Check size={14} /> : i + 1}
              </span>
              <span className="flow-label">{s.label}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
