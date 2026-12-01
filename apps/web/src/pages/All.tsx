import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Bell, Check, Copy, LifeBuoy, Mail, MessageSquareReply } from "lucide-react";
import Avatar from "../components/ui/Avatar";
import TicketCard from "../components/tickets/TicketCard";
import TicketRow from "../components/tickets/TicketRow";
import { useAuth } from "../hooks/useAuth";
import { useProfile } from "../hooks/useProfile";
import { appAddress, displayName, greeting } from "../lib/user";
import { useThreads, useThreadCounts } from "../hooks/useThreads";

export default function All() {
  const { tickets, loading: loadingThreads, failed } = useThreads();
  const PROMO_COUNT = useThreadCounts()?.promo ?? 0;
  const { user } = useAuth();
  const { username, loading } = useProfile();
  const address = appAddress(username);
  const [copied, setCopied] = useState(false);
  const open = tickets.filter((t) => t.category === "support" && t.status === "open");
  const updates = tickets.filter((t) => t.category === "updates");
  const waiting = tickets.filter((t) => t.status === "open" && t.awaiting === "you");
  const next = waiting[0];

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
          <p className="eyebrow">{new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}</p>
          <h1>{greeting()}, {displayName(user)}</h1>
        </div>
        {address ? (
          <button className="btn btn-ghost address-btn" onClick={copy}>
            <Mail size={16} /> <span className="btn-text">{address}</span>
            {copied ? <Check size={16} /> : <Copy size={16} />}
            <span className="sr-only">{copied ? "Copied" : "Copy address"}</span>
          </button>
        ) : (
          !loading && <span className="muted">Mailroom address not set up yet</span>
        )}
      </section>

      <section className={`focus ${next ? "" : "calm"}`} aria-label="What needs you">
        <div className="focus-main">
          {next ? (
            <>
              <div className="focus-tiles">
                {waiting.slice(0, 3).map((t) => <Avatar key={t.id} name={t.company} size={44} />)}
              </div>
              <div className="focus-text">
                <p className="eyebrow">Needs you</p>
                <h2>{waiting.length} {waiting.length === 1 ? "reply is" : "replies are"} waiting</h2>
                <p className="muted">{waiting.map((t) => t.company).join(", ")}</p>
              </div>
              <Link className="btn btn-primary" to={`/ticket/${next.id}`}>
                Reply to {next.company} <ArrowRight size={16} />
              </Link>
            </>
          ) : (
            <>
              <span className="focus-check"><Check size={22} /></span>
              <div className="focus-text">
                <h2>You're all caught up</h2>
                <p className="muted">Nothing needs your reply right now.</p>
              </div>
            </>
          )}
        </div>
      </section>

      <section className="stats" aria-label="Overview">
        <Link to="/" className="stat">
          <MessageSquareReply size={18} aria-hidden />
          <strong>{waiting.length}</strong><span>Need your reply</span>
        </Link>
        <Link to="/support" className="stat">
          <LifeBuoy size={18} aria-hidden />
          <strong>{open.length}</strong><span>Open tickets</span>
        </Link>
        <Link to="/updates" className="stat">
          <Bell size={18} aria-hidden />
          <strong>{updates.length}</strong><span>New updates</span>
        </Link>
      </section>

      <section>
        <div className="section-head">
          <h2>Open tickets</h2>
          <Link to="/support" className="link">See all</Link>
        </div>
        {failed && <p className="muted empty">Couldn't reach the server. Showing the last data we had.</p>}
        {loadingThreads ? (
          <p className="muted empty">Loading your tickets…</p>
        ) : (
          <div className="inbox">
            {open.map((t) => <TicketCard key={t.id} t={t} />)}
          </div>
        )}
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
        <span><strong>Newsletters &amp; Promotions:</strong> {PROMO_COUNT} handled automatically.</span>
        <button>Review</button>
      </section>
    </div>
  );
}