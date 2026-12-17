import { Link } from "react-router-dom";
import { Badge } from "@/components/arc/badge/badge";
import { ShieldAlert } from "lucide-react";
import type { Ticket } from "../../mocks/data";
import Avatar from "../ui/Avatar";
import TicketMenu from "./TicketMenu";
import TicketShell from "./TicketShell";
import styles from "./ticket.module.css";

/** Compact row for updates and notices: nothing to reply to, so no status chips. */
export default function TicketRow({ t }: { t: Ticket }) {
  return (
    <TicketShell id={t.id} subject={t.subject}>
      <TicketMenu id={t.id} subject={t.subject}>
      <Link draggable={false} to={`/ticket/${t.id}`} className={`${styles.row} ${styles.compact}`}>
        <Avatar name={t.company} size={40} />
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
        </div>
      </Link>
      </TicketMenu>
    </TicketShell>
  );
}
