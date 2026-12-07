import { useState } from "react";
import { Link } from "react-router-dom";
import { Check, Copy, Mail, PartyPopper } from "lucide-react";
import TicketCard from "../components/tickets/TicketCard";
import TicketRow from "../components/tickets/TicketRow";
import FilterTabs from "../components/tickets/FilterTabs";
import { TicketListSkeleton } from "../components/tickets/TicketSkeleton";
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

  const options: { value: Filter; label: string; count?: number }[] = [
    { value: "all", label: "Inbox" },
    { value: "needs", label: "Needs reply", count: counts?.support.awaitingYou ?? inboxMail.filter(needsYou).length },
    { value: "open", label: "Tickets", count: counts?.support.open },
    { value: "updates", label: "Updates", count: counts?.update },
  ];

  const copy = async () => {
    if (!address) return;
    await navigator.clipboard.writeText(address);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="page mail-page">
      <section className="page-head">
        <div>
          <p className="eyebrow">
            {new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}
          </p>
          <h1>{greeting()}, {displayName(user)}</h1>
        </div>
        {address ? (
          <button className="btn btn-ghost address-btn" onClick={copy}>
            <Mail size={16} /> <span className="btn-text">{address}</span>
            {copied ? <Check size={16} /> : <Copy size={16} />}
            <span className="sr-only">{copied ? "Copied" : "Copy address"}</span>
          </button>
        ) : (
          !profileLoading && (
            <span className="address-empty">
              <Mail size={16} aria-hidden /> Mailroom address not set up yet
            </span>
          )
        )}
      </section>

      <div className="mail-toolbar">
        <SearchBar value={query} onChange={setQuery} />
        <FilterTabs options={options} value={filter} onChange={setFilter} />
      </div>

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
