import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Bell, Check, ChevronRight, Copy, LifeBuoy, Mail, MessageSquareReply } from "lucide-react";
import Avatar from "../components/ui/Avatar";
import TicketCard from "../components/tickets/TicketCard";
import TicketRow from "../components/tickets/TicketRow";
import { RowListSkeleton, TicketListSkeleton } from "../components/tickets/TicketSkeleton";
import { useAuth } from "../hooks/useAuth";
import { useProfile } from "../hooks/useProfile";
import { useThreadCounts, useThreads } from "../hooks/useThreads";
import { appAddress, displayName, greeting } from "../lib/user";

export default function All() {
  const { user } = useAuth();
  const { username, loading } = useProfile();
  const address = appAddress(username);
  const [copied, setCopied] = useState(false);
  const { tickets, loading: threadsLoading } = useThreads();
  const counts = useThreadCounts();
  // Only true on the very first load. After that the last numbers stay on screen while they refresh.
  const statsLoading = counts === undefined && threadsLoading;
  const open = tickets.filter((t) => t.category === "support" && t.status === "open");
  const updates = tickets.filter((t) => t.category === "updates");
  const waiting = tickets.filter((t) => t.status === "open" && t.awaiting === "you");
  const next = waiting[0];
  // Badge numbers come from the server so they stay right past the first 100 threads.
  const waitingN = counts?.support.awaitingYou ?? waiting.length;
  const openN = counts?.support.open ?? open.length;
  const updatesN = counts?.update ?? updates.length;
  const PROMO_COUNT = counts?.promo ?? 0;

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
          !loading && (
            <span className="address-empty">
              <Mail size={16} aria-hidden /> Mailroom address not set up yet
            </span>
          )
        )}
      </section>

      <section className={`focus ${next && !threadsLoading ? "" : "calm"}`} aria-label="What needs you">
        <div className="focus-main">
          {threadsLoading ? (
            <div className="focus-text" role="status" aria-label="Checking for replies">
              <h2 className="sk-text">You're all caught up</h2>
              <p className="muted sk-text">Nothing needs your reply right now.</p>
            </div>
          ) : next ? (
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
        <Link to="/" className={`stat tone-need ${waitingN === 0 ? "is-zero" : ""}`}>
          <div className="stat-ico"><MessageSquareReply size={18} aria-hidden /></div>
          <strong>{statsLoading ? <span className="sk-text">00</span> : waitingN}</strong>
          <span className="stat-label">Need your reply</span>
          <ChevronRight className="stat-chev" size={16} aria-hidden />
        </Link>
        <Link to="/support" className={`stat tone-open ${openN === 0 ? "is-zero" : ""}`}>
          <div className="stat-ico"><LifeBuoy size={18} aria-hidden /></div>
          <strong>{statsLoading ? <span className="sk-text">00</span> : openN}</strong>
          <span className="stat-label">Open tickets</span>
          <ChevronRight className="stat-chev" size={16} aria-hidden />
        </Link>
        <Link to="/updates" className={`stat tone-update ${updatesN === 0 ? "is-zero" : ""}`}>
          <div className="stat-ico"><Bell size={18} aria-hidden /></div>
          <strong>{statsLoading ? <span className="sk-text">00</span> : updatesN}</strong>
          <span className="stat-label">New updates</span>
          <ChevronRight className="stat-chev" size={16} aria-hidden />
        </Link>
      </section>

      <section>
        <div className="section-head">
          <h2>Open tickets</h2>
          <Link to="/support" className="link">See all</Link>
        </div>
        {threadsLoading ? (
          <TicketListSkeleton count={2} />
        ) : open.length > 0 ? (
          <div className="inbox">
            {open.map((t) => <TicketCard key={t.id} t={t} />)}
          </div>
        ) : (
          <p className="strip">No open tickets. Support conversations will appear here.</p>
        )}
      </section>

      <section>
        <div className="section-head">
          <h2>Recent updates</h2>
          <Link to="/updates" className="link">See all</Link>
        </div>
        {threadsLoading ? (
          <RowListSkeleton count={2} />
        ) : updates.length > 0 ? (
          <ul className="rows">
            {updates.map((t) => <TicketRow key={t.id} t={t} />)}
          </ul>
        ) : (
          <p className="strip">No updates yet. Tracking and account notices will appear here.</p>
        )}
      </section>

      <section className="strip">
        <span><strong>Newsletters &amp; Promotions:</strong> {statsLoading ? <span className="sk-text">0</span> : PROMO_COUNT} handled automatically.</span>
        {PROMO_COUNT > 0 && <button>Review</button>}
      </section>
    </div>
  );
}
