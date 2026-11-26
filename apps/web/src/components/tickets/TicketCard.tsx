import { Link } from "react-router-dom";
import type { Ticket } from "../../mocks/data";
import Avatar from "../ui/Avatar";
import StatusBadge from "./StatusBadge";

export default function TicketCard({ t }: { t: Ticket }) {
  return (
    <Link to={`/ticket/${t.id}`} className="card">
      <div className="card-top">
        <Avatar name={t.company} />
        <div className="card-title">
          <strong>{t.company}</strong>
          <span>{t.subject}</span>
        </div>
        <StatusBadge status={t.status} />
      </div>
      <p className="card-preview">{t.preview}</p>
      <div className="card-foot">
        <span>{t.at}</span>
        {t.awaiting && (
          <span className={t.awaiting === "you" ? "needs-you" : ""}>
            {t.awaiting === "you" ? "Awaiting your reply" : "Awaiting company reply"}
          </span>
        )}
      </div>
    </Link>
  );
}