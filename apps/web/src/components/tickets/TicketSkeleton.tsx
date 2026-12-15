import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import type { Ticket } from "../../mocks/data";
import Avatar from "../ui/Avatar";
import "./skeleton.css";
import rows from "./ticket.module.css";

/** Same geometry as a TicketCard row, so nothing jumps when the data arrives. */
export function TicketCardSkeleton() {
  return (
    <li className={rows.item} aria-hidden="true">
      <div className={rows.row}>
        <span className={rows.skAvatar} style={{ width: 44, height: 44 }} />
        <div className={rows.body}>
          <div className={rows.top}>
            <span className={rows.skLine} style={{ width: "34%" }} />
            <span className={rows.skLine} style={{ width: 44, marginLeft: "auto" }} />
          </div>
          <span className={rows.skLine} style={{ width: "62%", height: 13, marginTop: 6 }} />
          <span className={rows.skLine} style={{ width: "86%", marginTop: 6 }} />
          <span className={rows.skLine} style={{ width: 84, height: 20, marginTop: 8, borderRadius: 6 }} />
        </div>
      </div>
    </li>
  );
}

export function TicketListSkeleton({ count = 3 }: { count?: number }) {
  return (
    <ul className={rows.list} role="status" aria-label="Loading tickets">
      {Array.from({ length: count }, (_, i) => <TicketCardSkeleton key={i} />)}
    </ul>
  );
}

export function TicketRowSkeleton() {
  return (
    <li className={rows.item} aria-hidden="true">
      <div className={`${rows.row} ${rows.compact}`}>
        <span className={rows.skAvatar} style={{ width: 40, height: 40 }} />
        <div className={rows.body}>
          <div className={rows.top}>
            <span className={rows.skLine} style={{ width: "30%" }} />
            <span className={rows.skLine} style={{ width: 44, marginLeft: "auto" }} />
          </div>
          <span className={rows.skLine} style={{ width: "60%", height: 13, marginTop: 6 }} />
          <span className={rows.skLine} style={{ width: "82%", marginTop: 6 }} />
        </div>
      </div>
    </li>
  );
}

export function RowListSkeleton({ count = 3 }: { count?: number }) {
  return (
    <ul className={rows.list} role="status" aria-label="Loading updates">
      {Array.from({ length: count }, (_, i) => <TicketRowSkeleton key={i} />)}
    </ul>
  );
}

/** The conversation page while its messages load. If the list already knows the ticket, the header is real. */
export function ThreadSkeleton({ ticket }: { ticket: Ticket | null }) {
  const isUpdate = ticket?.category === "updates";
  const isOther = ticket?.category === "security" || ticket?.category === "promo";
  return (
    <div className="ticket" role="status" aria-label="Loading conversation">
      <Link to={isOther ? "/other" : isUpdate ? "/updates" : "/support"} className="back">
        <ArrowLeft size={16} aria-hidden />
        <span>{isOther ? "Security & Promotions" : isUpdate ? "Updates & Tracking" : "Support & Complaints"}</span>
      </Link>

      <div className="ticket-layout">
        <div className="ticket-main">
          <header className="ticket-head">
            {ticket ? <Avatar name={ticket.company} size={52} /> : <span className="sk" style={{ width: 52, height: 52, borderRadius: 16 }} />}
            <div className="ticket-title">
              <p className="eyebrow">{isUpdate ? "Company update" : "Support conversation"}</p>
              {ticket ? <h1>{ticket.subject}</h1> : <h1 className="sk-text">Subject of the conversation</h1>}
              <p className="muted">{ticket ? `${ticket.company} · Last activity ${ticket.at}` : <span className="sk-text">Company · Last activity 2h ago</span>}</p>
            </div>
          </header>

          <section className="ticket-status-panel" aria-hidden="true">
            <span className="sk sk-bar" style={{ height: "1.25rem", width: "55%" }} />
            <span className="sk sk-bar" style={{ height: "2.5rem", width: "16rem", maxWidth: "100%" }} />
          </section>

          <section className="conversation-panel" aria-hidden="true">
            <div className="thread thread-sk" style={{ padding: "1rem" }}>
              <div className="bubble"><span className="sk sk-bar" style={{ height: "4.5rem", width: "min(26rem, 85%)" }} /></div>
              <div className="bubble you"><span className="sk sk-bar" style={{ height: "3rem", width: "min(18rem, 70%)", marginLeft: "auto" }} /></div>
              <div className="bubble"><span className="sk sk-bar" style={{ height: "5.5rem", width: "min(30rem, 90%)" }} /></div>
            </div>
          </section>
        </div>

        <aside className="ticket-aside" aria-hidden="true">
          <section className="ticket-details-card">
            <span className="sk sk-bar" style={{ height: "8rem", width: "100%" }} />
          </section>
        </aside>
      </div>
    </div>
  );
}
