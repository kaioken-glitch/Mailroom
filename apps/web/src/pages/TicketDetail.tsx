import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import MessageBubble from "../components/tickets/MessageBubble";
import ReplyBox from "../components/tickets/ReplyBox";
import StatusStepper from "../components/tickets/StatusStepper";
import { messages, tickets, type Msg, type Status } from "../mocks/data";

function Thread({ id }: { id: string }) {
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
  const send = (text: string) =>
    setThread((t) => [...t, { id: crypto.randomUUID(), from: "you", text, at: "Just now" }]);

  return (
    <div className="ticket">
      <Link to={isSupport ? "/support" : "/updates"} className="back">
        <ArrowLeft size={16} /> {isSupport ? "Support & Complaints" : "Updates & Tracking"}
      </Link>
      <header className="ticket-head">
        <h1>{ticket.subject}</h1>
        <p className="muted">{ticket.company}</p>
      </header>
      <StatusStepper status={status} onChange={setStatus} />
      <div className="thread">
        {thread.map((m) => <MessageBubble key={m.id} m={m} company={ticket.company} />)}
      </div>
      {isSupport && <ReplyBox onSend={send} />}
    </div>
  );
}

export default function TicketDetail() {
  const { id = "" } = useParams();
  return <Thread key={id} id={id} />;
}