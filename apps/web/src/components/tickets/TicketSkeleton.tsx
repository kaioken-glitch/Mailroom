import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import type { Ticket } from "../../mocks/data";
import Avatar from "../ui/Avatar";
import "./skeleton.css";

/** Same markup as TicketCard, with see-through text, so it has the same height. */
export function TicketCardSkeleton() {
  return (
    <div className="mail-row is-skeleton" aria-hidden="true">
      <span className="mail-dot" />
      <span className="sk" style={{ width: 40, height: 40 }} />
      <div className="mail-main">
        <div className="mail-line"><span className="mail-from sk-text">Company name</span></div>
        <p className="mail-sub sk-text">Subject of the conversation and a short preview of the latest message</p>
        <div className="mail-tags"><span className="sk-text">Reply needed</span></div>
      </div>
      <time className="mail-time sk-text">2h ago</time>
    </div>
  );
}

export function TicketListSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="mail-list" role="status" aria-label="Loading tickets">
      {Array.from({ length: count }, (_, i) => <TicketCardSkeleton key={i} />)}
    </div>
  );
}

export function TicketRowSkeleton() {
  return (
    <li aria-hidden="true">
      <div className="mail-row compact is-skeleton">
        <span className="mail-dot" />
        <span className="sk" style={{ width: 36, height: 36 }} />
        <div className="mail-main">
          <div className="mail-line"><span className="mail-from sk-text">Company</span></div>
          <p className="mail-sub sk-text">Loading the latest update from this company</p>
        </div>
        <time className="mail-time sk-text">2h ago</time>
      </div>
    </li>
  );
}

export function RowListSkeleton({ count = 3 }: { count?: number }) {
  return (
    <ul className="mail-list" role="status" aria-label="Loading updates">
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
