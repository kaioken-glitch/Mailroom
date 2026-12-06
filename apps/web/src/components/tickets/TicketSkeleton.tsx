import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import type { Ticket } from "../../mocks/data";
import Avatar from "../ui/Avatar";
import "./skeleton.css";

// Long enough to fill two lines of the narrowest card.
const FILLER = "Loading the latest message from this conversation so the card keeps its size while it arrives here";

/** Same markup as TicketCard, with see-through text, so it has exactly the same height. */
export function TicketCardSkeleton() {
  return (
    <div className="card is-skeleton" aria-hidden="true">
      <span className="sk" style={{ width: 48, height: 48, marginTop: "0.125rem" }} />
      <div className="card-body">
        <div className="card-top">
          <span className="card-company sk-text">Company name</span>
          <time className="card-time sk-text">2h ago</time>
        </div>
        <strong className="card-subject sk-text">Subject of the conversation</strong>
        <p className="card-preview sk-text">{FILLER}</p>
        <div className="card-foot">
          <span className="sk-text">Awaiting your reply</span>
        </div>
      </div>
    </div>
  );
}

export function TicketListSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="inbox" role="status" aria-label="Loading tickets">
      {Array.from({ length: count }, (_, i) => <TicketCardSkeleton key={i} />)}
    </div>
  );
}

export function TicketRowSkeleton() {
  return (
    <li aria-hidden="true">
      <div className="row is-skeleton">
        <span className="sk" style={{ width: 30, height: 30 }} />
        <strong className="sk-text">Company</strong>
        <span className="row-text sk-text">Loading the latest update from this company</span>
        <time className="sk-text">2h ago</time>
      </div>
    </li>
  );
}

export function RowListSkeleton({ count = 3 }: { count?: number }) {
  return (
    <ul className="rows" role="status" aria-label="Loading updates">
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
