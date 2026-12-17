import type { ReactNode } from "react";
import { Trash2 } from "lucide-react";
import { SwipeActionsRow } from "@/components/arc/swipe-actions/swipe-actions";
import { canDelete, scheduleDelete } from "../../lib/deletion";
import styles from "./ticket.module.css";

/** The <li> around an inbox row. With delete switched on it also swipes and has a More actions button. */
export default function TicketShell({ id, subject, children }: { id: string; subject: string; children: ReactNode }) {
  if (!canDelete) return <li className={styles.item}>{children}</li>;
  return (
    <SwipeActionsRow label={subject} className={styles.swipe}
      trailing={[{ label: "Delete", icon: <Trash2 size={18} />, tone: "danger", onSelect: () => void scheduleDelete(id, subject) }]}>
      {children}
    </SwipeActionsRow>
  );
}
