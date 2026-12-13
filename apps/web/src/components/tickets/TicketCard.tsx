import { Link } from "react-router-dom";
import { ShieldAlert } from "lucide-react";
import type { Ticket } from "../../mocks/data";
import { domainFor } from "../../lib/logo";
import Avatar from "../ui/Avatar";
import StatusBadge from "./StatusBadge";

/** One inbox row: unread dot, sender, subject + preview, and whose turn it is. */
export default function TicketCard({ t }: { t: Ticket }) {
  const mine = t.status === "open" && t.awaiting === "you";
  const domain = domainFor(t.company);
  return (
    <Link to={`/ticket/${t.id}`} className={`mail-row ${mine ? "unread" : ""}`}>
      <span className="mail-dot" aria-hidden />
      {mine && <span className="sr-only">Unread, awaiting your reply.</span>}
      <Avatar name={t.company} domain={domain} size={40} />
      <div className="mail-main">
        <div className="mail-line">
          <span className="mail-from">{t.company}</span>
          {t.unverified && <span className="badge unverified" title="We could not confirm who sent this"><ShieldAlert size={13} aria-hidden /> Unverified</span>}
        </div>
        <p className="mail-sub">
          <strong>{t.subject}</strong>
          <span> — {t.preview}</span>
        </p>
        <div className="mail-tags">
          {mine ? (
            <span className="mail-chip need">Reply needed</span>
          ) : (
            <>
              <StatusBadge status={t.status} />
              {t.awaiting === "company" && <span className="mail-wait">Waiting on {t.company}</span>}
            </>
          )}
        </div>
      </div>
      <time className="mail-time">{t.at}</time>
    </Link>
  );
}
