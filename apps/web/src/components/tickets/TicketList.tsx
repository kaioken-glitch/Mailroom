import type { ReactNode } from "react";
import styles from "./ticket.module.css";

/** One rounded surface holding a group of rows. Rows are <li> elements (TicketCard, TicketRow). */
export default function TicketList({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <ul className={styles.list} aria-label={label}>
      {children}
    </ul>
  );
}

/** A titled group, such as "Needs your reply". */
export function TicketGroup({ title, count, children }: { title: string; count?: number; children: ReactNode }) {
  return (
    <section className={styles.group} aria-label={title}>
      <h2 className={styles.groupTitle}>
        {title}
        {count !== undefined && <span className="tnum" style={{ color: "var(--text-secondary)", fontWeight: 500 }}>{count}</span>}
      </h2>
      {children}
    </section>
  );
}
