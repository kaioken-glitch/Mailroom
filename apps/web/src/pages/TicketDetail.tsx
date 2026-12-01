import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import Avatar from "../components/ui/Avatar";
import MessageBubble from "../components/tickets/MessageBubble";
import ReplyBox from "../components/tickets/ReplyBox";
import StatusStepper from "../components/tickets/StatusStepper";
import { useAuth } from "../hooks/useAuth";
import type { ReplyContext } from "../lib/replies";
import { loadSettings } from "../lib/settings";
import { displayName } from "../lib/user";
import { ageDays, messages, tickets, type Msg, type Status } from "../mocks/data";

function Thread({ id }: { id: string }) {
  const { user } = useAuth();
  const ticket = tickets.find((t) => t.id === id);
  const [status, setStatus] = useState<Status>(ticket?.status ?? "open");
  const [thread, setThread] = useState<Msg[]>(
    () =>
      messages[id] ??
      (ticket ? [{ id: "m0", from: "company", text: ticket.preview, at: ticket.at }] : []),
  );

  if (!ticket) {
    return (
      <p>
        Ticket not found. <Link to="/" className="link">Back to All</Link>
      </p>
    );
  }

  const isSupport = ticket.category === "support";
  const real = thread.filter((m) => !m.forwarded);
  const last = real[real.length - 1];
  const ctx: ReplyContext = {
    company: ticket.company,
    subject: ticket.subject,
    userName: loadSettings().name.trim() || displayName(user),
    daysWaiting: last?.at === "Just now" ? 0 : (ageDays[id] ?? 0),
    status,
    awaiting: status === "resolved" ? null : last?.from === "you" ? "company" : "you",
  };

  const send = (text: string) =>
    setThread((t) => [...t, { id: crypto.randomUUID(), from: "you", text, at: "Just now" }]);

  return (
    <div className="ticket">
      <Link to={isSupport ? "/support" : "/updates"} className="back">
        <ArrowLeft size={16} aria-hidden />
        <span>{isSupport ? "Support & Complaints" : "Updates & Tracking"}</span>
      </Link>

      <div className="ticket-layout">
        <div className="ticket-main">
          <header className="ticket-head">
            <Avatar name={ticket.company} size={52} />
            <div className="ticket-title">
              <p className="eyebrow">{isSupport ? "Support conversation" : "Company update"}</p>
              <h1>{ticket.subject}</h1>
              <p className="muted">{ticket.company} · Last activity {ticket.at}</p>
            </div>
          </header>

          <section className="ticket-status-panel" aria-label="Ticket status">
            <div className="ticket-status-copy">
              <div>
                <h2>Status</h2>
                <p className="muted">
                  {!isSupport
                    ? "This update is saved in your history."
                    : status === "resolved"
                      ? "This conversation is marked resolved."
                      : ctx.awaiting === "you"
                        ? "The company is waiting for your reply."
                        : `A reply from ${ticket.company} is next.`}
                </p>
              </div>
              <span className={`ticket-status-label ${status}`}>{status === "open" ? "Open" : status === "update" ? "Update" : "Resolved"}</span>
            </div>
            <StatusStepper status={status} onChange={setStatus} />
          </section>

          <section className="conversation-panel" aria-label="Conversation messages">
            <div className="conversation-head">
              <div>
                <p className="eyebrow">MESSAGE HISTORY</p>
                <h2>Conversation</h2>
              </div>
              <span className="message-count">{thread.length} {thread.length === 1 ? "message" : "messages"}</span>
            </div>
            <div className="thread">
              {thread.map((m) => <MessageBubble key={m.id} m={m} company={ticket.company} />)}
            </div>
          </section>

          {isSupport && <ReplyBox ctx={ctx} onSend={send} />}
        </div>

        <aside className="ticket-aside" aria-label="Ticket details">
          <section className="ticket-details-card">
            <p className="eyebrow">CONVERSATION DETAILS</p>
            <div className="ticket-company">
              <Avatar name={ticket.company} size={38} />
              <div>
                <strong>{ticket.company}</strong>
                <span className="muted">{isSupport ? "Support team" : "Company updates"}</span>
              </div>
            </div>
            <dl className="ticket-facts">
              <div>
                <dt>Category</dt>
                <dd>{isSupport ? "Support" : "Update"}</dd>
              </div>
              <div>
                <dt>Last activity</dt>
                <dd>{ticket.at}</dd>
              </div>
            </dl>
          </section>
          <section className={`ticket-next-step ${isSupport && ctx.awaiting ? "waiting" : "complete"}`}>
            <p className="eyebrow">NEXT STEP</p>
            <strong>
              {!isSupport
                ? "No reply needed"
                : status === "resolved"
                ? "Conversation resolved"
                : ctx.awaiting === "you"
                  ? "Your reply is needed"
                  : ctx.awaiting === "company"
                    ? `Waiting for ${ticket.company}`
                    : "No action needed"}
            </strong>
            <p className="muted">
              {!isSupport
                ? "Company updates are saved here for you to refer back to."
                : status === "resolved"
                ? "You can still read the full conversation above."
                : ctx.awaiting === "you"
                  ? "Reply below when you are ready."
                  : "We’ll keep this conversation together here."}
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}

export default function TicketDetail() {
  const { id = "" } = useParams();
  return <Thread key={id} id={id} />;
}