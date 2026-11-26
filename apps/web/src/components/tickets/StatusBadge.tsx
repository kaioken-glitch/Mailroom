import type { Status } from "../../mocks/data";

const label: Record<Status, string> = { open: "Open / Active", update: "Update", resolved: "Resolved" };

export default function StatusBadge({ status }: { status: Status }) {
  return (
    <span className="badge" style={{ color: `var(--${status}-fg)`, background: `var(--${status}-bg)` }}>
      {label[status]}
    </span>
  );
}