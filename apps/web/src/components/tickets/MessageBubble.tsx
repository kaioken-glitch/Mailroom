import type { Msg } from "../../mocks/data";
import { Forward } from "lucide-react";
import Avatar from "../ui/Avatar";

export default function MessageBubble({ m, company }: { m: Msg; company: string }) {
  if (m.forwarded) {
    return (
      <div className="forwarded">
        <span>
          <Forward size={14} aria-hidden />
          <span>Forwarded to your personal inbox</span>
          <strong>{m.text}</strong>
          <time>{m.at}</time>
        </span>
      </div>
    );
  }
  const isYou = m.from === "you";
  return (
    <article className={`message-row ${isYou ? "is-you" : ""}`}>
      {!isYou && <Avatar name={company} size={32} />}
      <div className="message-content">
        <div className="message-meta">
          <strong>{isYou ? "You" : company}</strong>
          {m.unverified && <span className="badge unverified">Sender not verified</span>}
          <time>{m.at}</time>
        </div>
        <div className={`bubble ${isYou ? "you" : ""}`}>
          <p>{m.text}</p>
        </div>
      </div>
      {isYou && <Avatar name="You" size={32} />}
    </article>
  );
}