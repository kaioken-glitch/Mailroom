import { useState } from "react";
import { Link } from "react-router-dom";
import { Bell, Check, Copy, Inbox, LifeBuoy, Mail, PartyPopper, Reply } from "lucide-react";
import TicketCard from "../components/tickets/TicketCard";
import TicketRow from "../components/tickets/TicketRow";
import { TicketListSkeleton } from "../components/tickets/TicketSkeleton";
import SupportSheet from "../components/support/SupportSheet";
import ComposeLink from "../components/tickets/ComposeLink";
import Island from "../components/ui/Island";
import SearchBar from "../components/ui/SearchBar";
import { useAuth } from "../hooks/useAuth";
import { useProfile } from "../hooks/useProfile";
import { useThreadCounts, useThreads } from "../hooks/useThreads";
import { matchesQuery } from "../lib/search";
import { appAddress, displayName, greeting } from "../lib/user";

type Filter = "all" | "needs" | "open" | "updates";

export default function All() {
  const { user } = useAuth();
  const { username, loading: profileLoading } = useProfile();
  const address = appAddress(username);
  const [copied, setCopied] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const { tickets, loading } = useThreads();
  const counts = useThreadCounts();

  const inboxMail = tickets.filter(
    (t) => (t.category === "support" && t.status !== "resolved") || t.category === "updates",
  );
  const needsYou = (t: (typeof tickets)[number]) => t.status === "open" && t.awaiting === "you";

  const visible = inboxMail
    .filter((t) => matchesQuery(t, query))
    .filter((t) => {
      if (filter === "needs") return needsYou(t);
      if (filter === "open") return t.category === "support";
      if (filter === "updates") return t.category === "updates";
      return true;
    });

  const waiting = visible.filter(needsYou);
  const rest = visible.filter((t) => !needsYou(t));
  const PROMO_COUNT = counts?.promo ?? 0;

  const needsCount = counts?.support.awaitingYou ?? inboxMail.filter(needsYou).length;
  const bins: { value: Filter; label: string; count: number; icon: typeof Inbox; tone: string }[] = [
    { value: "all", label: "Inbox", count: inboxMail.length, icon: Inbox, tone: "tickets" },
    { value: "needs", label: "Needs reply", count: needsCount, icon: Reply, tone: "needs" },
    { value: "open", label: "Tickets", count: counts?.support.open ?? 0, icon: LifeBuoy, tone: "tickets" },
    { value: "updates", label: "Updates", count: counts?.update ?? 0, icon: Bell, tone: "updates" },
  ];

  const copy = async () => {
    if (!address) return;
    await navigator.clipboard.writeText(address);
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  return (
    <div className="page mail-page">
      <section className="desk">
        <button type="button" className="desk-help" aria-label="Help and feedback" title="Help and feedback" onClick={() => setSupportOpen(true)}>
          <LifeBuoy size={20} aria-hidden />
        </button>
        <div className="desk-main">
          <p className="eyebrow">
            {new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}
          </p>
          <h1>{greeting()}, {displayName(user)}</h1>
          {!loading && (
            <p className="desk-sub">
              {needsCount > 0 ? (
                <>
                  <button type="button" className="desk-sub-link" onClick={() => setFilter("needs")}>
                    {needsCount} {needsCount === 1 ? "conversation needs" : "conversations need"} your reply
                  </button>
                  .
                </>
              ) : (
                "You're all caught up. Nothing needs you right now."
              )}
            </p>
          )}
          <ComposeLink />
        </div>
        {address ? (
          <div className="desk-stub">
            <span className="desk-stub-label">Your Mailroom address</span>
            <div className="desk-address">
              <code className="desk-stub-addr">{address}</code>
              <button className="btn btn-primary desk-copy" onClick={copy}>
                {copied ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}
                {copied ? "Copied" : "Copy"}
              </button>
            </div>
          </div>
        ) : (
          !profileLoading && (
            <span className="address-empty">
              <Mail size={16} aria-hidden /> Mailroom address not set up yet
            </span>
          )
        )}
      </section>

      <SupportSheet open={supportOpen} onClose={() => setSupportOpen(false)} />
      <Island open={copied} icon={<Check size={18} />} title="Address copied" />

      <div className="bins" role="tablist" aria-label="Filter mail">
        {bins.map(({ value, label, count, icon: Icon, tone }) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={filter === value}
            className={`bin bin--${tone}`}
            onClick={() => setFilter(value)}
          >
            <span className="bin-ico"><Icon size={18} aria-hidden /></span>
            <strong>{count}</strong>
            <span className="bin-label">{label}</span>
          </button>
        ))}
      </div>

      <SearchBar value={query} onChange={setQuery} />

      {loading ? (
        <TicketListSkeleton />
      ) : visible.length === 0 ? (
        <div className="mail-empty">
          <span className="mail-empty-ico"><PartyPopper size={22} aria-hidden /></span>
          <strong>{query ? "No mail matches your search" : filter === "needs" ? "You're all caught up" : "Nothing here yet"}</strong>
          <p className="muted">
            {query
              ? "Try a different sender or subject."
              : filter === "needs"
                ? "Nothing needs your reply right now."
                : "Support conversations and company updates will appear here."}
          </p>
        </div>
      ) : (
        <>
          {waiting.length > 0 && (
            <section aria-label="Needs your reply">
              <h2 className="mail-group">Needs your reply <span>{waiting.length}</span></h2>
              <div className="mail-list">
                {waiting.map((t) => <TicketCard key={t.id} t={t} />)}
              </div>
            </section>
          )}
          {rest.length > 0 && (
            <section aria-label="Everything else">
              {waiting.length > 0 && <h2 className="mail-group">Earlier</h2>}
              <ul className="mail-list">
                {rest.map((t) =>
                  t.category === "support" ? (
                    <li key={t.id}><TicketCard t={t} /></li>
                  ) : (
                    <TicketRow key={t.id} t={t} />
                  ),
                )}
              </ul>
            </section>
          )}
        </>
      )}

      <section className="mail-footnote">
        <span><strong>Newsletters &amp; promotions:</strong> {PROMO_COUNT} handled automatically.</span>
        {PROMO_COUNT > 0 && <Link to="/other" className="link">Review</Link>}
      </section>
    </div>
  );
}