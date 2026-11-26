import { useState } from "react";
import { Link } from "react-router-dom";
import { Check, Copy, Mail } from "lucide-react";
import TicketCard from "../components/tickets/TicketCard";
import TicketRow from "../components/tickets/TicketRow";
import { useAuth } from "../hooks/useAuth";
import { useProfile } from "../hooks/useProfile";
import { appAddress, displayName, greeting } from "../lib/user";
import { PROMO_COUNT, tickets } from "../mocks/data";

export default function All() {
  const { user } = useAuth();
  const { username, loading } = useProfile();
  const address = appAddress(username);
  const [copied, setCopied] = useState(false);
  const open = tickets.filter((t) => t.category === "support" && t.status === "open");
  const updates = tickets.filter((t) => t.category === "updates");

  const copy = async () => {
    if (!address) return;
    await navigator.clipboard.writeText(address);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="page">
      <section className="page-head">
        <div>
          <h1>
            {greeting()}, {displayName(user)}
          </h1>
          <p className="muted">
            {open.length} open tickets, {updates.length} new updates
          </p>
        </div>
        {address ? (
          <button className="btn btn-primary" onClick={copy}>
            <Mail size={16} /> <span className="btn-text">{address}</span>
            {copied ? <Check size={16} /> : <Copy size={16} />}
            <span className="sr-only">{copied ? "Copied" : "Copy address"}</span>
          </button>
        ) : (
          !loading && <span className="muted">Mailroom address not set up yet</span>
        )}
      </section>

      <section>
        <div className="section-head">
          <h2>Open tickets</h2>
          <Link to="/support" className="link">See all</Link>
        </div>
        <div className="grid-2">
          {open.map((t) => <TicketCard key={t.id} t={t} />)}
        </div>
      </section>

      <section>
        <div className="section-head">
          <h2>Recent updates</h2>
          <Link to="/updates" className="link">See all</Link>
        </div>
        <ul className="rows">
          {updates.map((t) => <TicketRow key={t.id} t={t} />)}
        </ul>
      </section>

      <section className="strip">
        <strong>Newsletters &amp; Promotions:</strong> {PROMO_COUNT} handled automatically.{" "}
        <button>Review</button>
      </section>
    </div>
  );
}