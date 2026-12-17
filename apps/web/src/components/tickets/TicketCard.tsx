import { Link } from "react-router-dom";
import { ShieldAlert } from "lucide-react";
import { Badge } from "@/components/arc/badge/badge";
import type { Ticket } from "../../mocks/data";
import { domainFor } from "../../lib/logo";
import Avatar from "../ui/Avatar";
import StatusBadge from "./StatusBadge";
import TicketMenu from "./TicketMenu";
import TicketShell from "./TicketShell";
import styles from "./ticket.module.css";

/**
 * One support conversation as an inbox row (renders an <li>, put it inside TicketList).
 * Reading order: who, what, the latest words, then whose turn it is.
 */
export default function TicketCard({ t }: { t: Ticket }) {
  const mine = t.status === "open" && t.awaiting === "you";
  return (
    <TicketShell id={t.id} subject={t.subject}>
    <TicketMenu id={t.id} subject={t.subject}>
      <Link draggable={false} to={`/ticket/${t.id}`} className={`${styles.row} ${mine ? styles.needs : ""}`}>
        <Avatar name={t.company} domain={domainFor(t.company)} size={44} />
        <div className={styles.body}>
          <div className={styles.top}>
            <span className={styles.from}>{t.company}</span>
            {t.unverified && (
              <Badge size="sm" tone="warning" icon={<ShieldAlert size={12} />} title="We could not confirm who sent this">
                Unverified
              </Badge>
            )}
            <time className={styles.time}>{t.at}</time>
          </div>
          <p className={styles.subject}>{t.subject}</p>
          <p className={styles.preview}>{t.preview}</p>
          <div className={styles.meta}>
            {mine ? (
              <Badge size="sm" tone="warning" dot>Reply needed</Badge>
            ) : (
              <>
                <StatusBadge status={t.status} />
                {t.awaiting === "company" && <span>Waiting on {t.company}</span>}
              </>
            )}
          </div>
        </div>
      </Link>
    </TicketMenu>
    </TicketShell>
  );
}
