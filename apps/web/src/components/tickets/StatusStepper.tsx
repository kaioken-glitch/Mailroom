import type { Status } from "../../mocks/data";

const steps: { value: Status; label: string }[] = [
  { value: "open", label: "Open / Active" },
  { value: "update", label: "Update" },
  { value: "resolved", label: "Resolved" },
];

export default function StatusStepper({ status, onChange }: { status: Status; onChange: (s: Status) => void }) {
  return (
    <div className="tabs" role="group" aria-label="Ticket status">
      {steps.map((s) => (
        <button
          key={s.value}
          className="tab"
          aria-pressed={status === s.value}
          onClick={() => onChange(s.value)}
          style={
            status === s.value
              ? { color: `var(--${s.value}-fg)`, background: `var(--${s.value}-bg)`, borderColor: "transparent" }
              : undefined
          }
        >
          {s.label}
        </button>
      ))}
    </div>
  );
}