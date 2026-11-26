import type { Msg } from "../../mocks/data";

export default function MessageBubble({ m, company }: { m: Msg; company: string }) {
  if (m.forwarded) {
    return (
      <div className="forwarded">
        <span>Forwarded to Personal Inbox: {m.text}</span>
      </div>
    );
  }
  return (
    <div className={`bubble ${m.from === "you" ? "you" : ""}`}>
      <p>{m.text}</p>
      <small>
        {m.from === "you" ? "You" : company}, {m.at}
      </small>
    </div>
  );
}