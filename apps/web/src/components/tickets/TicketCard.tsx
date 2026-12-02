import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import type { Ticket } from "../../mocks/data";
import { domainFor } from "../../lib/logo";
import { threadIntent } from "../../lib/prefetch";
import Avatar from "../ui/Avatar";
import StatusBadge from "./StatusBadge";

/** One inbox card: who it's from, what it's about, and whose turn it is. */
export default function TicketCard({ t }: { t: Ticket }) {
  const mine = t.status === "open" && t.awaiting === "you";
  const domain = domainFor(t.company);
  return (
    <Link to={`/ticket/${t.id}`} className={`card ${mine ? "is-mine" : ""}`} {...threadIntent(t.id)}>
      <Avatar name={t.company} domain={domain} size={48} />
      <div className="card-body">
        <div className="card-top">
          <span className="card-company">{t.company}</span>
          {t.unverified && <span className="badge unverified" title="We could not confirm who sent this">Unverified</span>}
          {domain && <span className="card-domain">{domain}</span>}
          <time className="card-time">{t.at}</time>
        </div>
        <strong className="card-subject">{t.subject}</strong>
        <p className="card-preview">{t.preview}</p>
        <div className="card-foot">
          <span className="ref">№ {t.id.toUpperCase()}</span>
          {mine ? (
            <span className="needs-you">Awaiting your reply</span>
          ) : (
            <>
              <StatusBadge status={t.status} />
              {t.awaiting === "company" && <span>Waiting on {t.company}</span>}
            </>
          )}
        </div>
      </div>
      <ChevronRight className="card-go" size={18} aria-hidden />
    </Link>
  );
}