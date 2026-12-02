import { Link } from "react-router-dom";
import type { Ticket } from "../../mocks/data";
import { threadIntent } from "../../lib/prefetch";
import Avatar from "../ui/Avatar";

export default function TicketRow({ t }: { t: Ticket }) {
  return (
    <li>
      <Link to={`/ticket/${t.id}`} className="row" {...threadIntent(t.id)}>
        <Avatar name={t.company} size={30} />
        <strong>{t.company}</strong>
        {t.unverified && <span className="badge unverified" title="We could not confirm who sent this">Unverified</span>}
        <span className="row-text">{t.preview}</span>
        <time>{t.at}</time>
      </Link>
    </li>
  );
}