import { Badge } from "@/components/arc/badge/badge";
import type { Status } from "../../mocks/data";

const label: Record<Status, string> = { open: "Open", update: "Update", resolved: "Resolved" };
const tone = { open: "warning", update: "info", resolved: "success" } as const;

/** Status is always a word, never colour alone. */
export default function StatusBadge({ status }: { status: Status }) {
  return <Badge size="sm" tone={tone[status]} dot>{label[status]}</Badge>;
}
