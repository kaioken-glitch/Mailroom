import { Link } from "react-router-dom";
import type { Ticket } from "../../mocks/data";
import Avatar from "../ui/Avatar";

/** Compact inbox row for updates and notices (nothing to reply to). */
export default function TicketRow({ t }: { t: Ticket }) {
  return (
    <li>
      <Link to={`/ticket/${t.id}`} className="mail-row compact">
        <span className="mail-dot" aria-hidden />
        <Avatar name={t.company} size={36} />
        <div className="mail-main">
          <div className="mail-line">
            <span className="mail-from">{t.company}</span>
            {t.unverified && <span className="badge unverified" title="We could not confirm who sent this">Unverified</span>}
          </div>
          <p className="mail-sub">
            <strong>{t.subject}</strong>
            <span> — {t.preview}</span>
          </p>
        </div>
        <time className="mail-time">{t.at}</time>
      </Link>
    </li>
  );
}
