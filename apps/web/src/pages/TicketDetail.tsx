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
        <ArrowLeft size={16} /> {isSupport ? "Support & Complaints" : "Updates & Tracking"}
      </Link>
      <header className="ticket-head">
        <Avatar name={ticket.company} size={48} />
        <div>
          <h1>{ticket.subject}</h1>
          <p className="muted">{ticket.company} · {ticket.at}</p>
        </div>
      </header>
      <StatusStepper status={status} onChange={setStatus} />
      <div className="thread">
        {thread.map((m) => <MessageBubble key={m.id} m={m} company={ticket.company} />)}
      </div>
      {isSupport && <ReplyBox ctx={ctx} onSend={send} />}
    </div>
  );
}

export default function TicketDetail() {
  const { id = "" } = useParams();
  return <Thread key={id} id={id} />;
}