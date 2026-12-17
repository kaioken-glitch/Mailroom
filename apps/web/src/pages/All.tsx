import { useState } from "react";
import { Link } from "react-router-dom";
import { Check, ChevronRight, Copy, Inbox, LifeBuoy, Mail, ShieldCheck } from "lucide-react";
import { Button } from "@/components/arc/button/button";
import { EmptyState } from "@/components/arc/empty-state/empty-state";
import TicketCard from "../components/tickets/TicketCard";
import TicketRow from "../components/tickets/TicketRow";
import TicketList, { TicketGroup } from "../components/tickets/TicketList";
import { TicketListSkeleton } from "../components/tickets/TicketSkeleton";
import FilterTabs from "../components/tickets/FilterTabs";
import SupportSheet from "../components/support/SupportSheet";
import ComposeLink from "../components/tickets/ComposeLink";
import SearchBar from "../components/ui/SearchBar";
import { Toolbar } from "../components/ui/PageHeader";
import { useAuth } from "../hooks/useAuth";
import { useProfile } from "../hooks/useProfile";
import { useThreadCounts, useThreads } from "../hooks/useThreads";
import { useDeletion } from "../lib/deletion";
import { matchesQuery } from "../lib/search";
import { appAddress, displayName, greeting } from "../lib/user";
import styles from "./home.module.css";

type Filter = "all" | "needs" | "tickets" | "updates";

export default function All() {
  const { user } = useAuth();
  const { username, loading: profileLoading } = useProfile();
  const address = appAddress(username);
  const [copied, setCopied] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const { tickets, loading, failed } = useThreads();
  const counts = useThreadCounts();
  const deleting = useDeletion().hidden.size > 0;

  const inboxMail = tickets.filter(
    (t) => (t.category === "support" && t.status !== "resolved") || t.category === "updates",
  );
  const needsYou = (t: (typeof tickets)[number]) => t.status === "open" && t.awaiting === "you";

  const visible = inboxMail
    .filter((t) => matchesQuery(t, query))
    .filter((t) => {
      if (filter === "needs") return needsYou(t);
      if (filter === "tickets") return t.category === "support";
      if (filter === "updates") return t.category === "updates";
      return true;
    });

  const waiting = visible.filter(needsYou);
  const rest = visible.filter((t) => !needsYou(t));
  const promoCount = counts?.promo ?? 0;
  const needsCount = (deleting ? undefined : counts?.support.awaitingYou) ?? inboxMail.filter(needsYou).length;

  const filters: { value: Filter; label: string; count?: number }[] = [
    { value: "all", label: "All" },
    { value: "needs", label: "Needs reply", count: needsCount },
    { value: "tickets", label: "Tickets" },
    { value: "updates", label: "Updates" },
  ];

  const copy = async () => {
    if (!address) return;
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      /* clipboard blocked: the address is still selectable on the page */
    }
  };

  const emptyCopy = query
    ? { title: "No mail matches your search", description: "Try a different sender or subject." }
    : filter === "needs"
      ? { title: "You're all caught up", description: "Nothing needs your reply right now." }
      : { title: "Nothing here yet", description: "Support conversations and company updates will appear here." };

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <div className={styles.greet}>
          <div className={styles.caught}>
            {!loading && !failed && needsCount === 0 && (
              <svg className={styles.seal} viewBox="0 0 40 32" aria-hidden>
                <rect x="3" y="6" width="34" height="22" rx="4" />
                <path className={styles.flap} d="M4 8l16 12L36 8" />
              </svg>
            )}
            <h1 className={styles.title}>
              {loading || failed ? "Inbox" : needsCount === 0 ? "All caught up" : `${needsCount} ${needsCount === 1 ? "needs" : "need"} your reply`}
            </h1>
          </div>
          <p className={styles.sub}>
            {greeting()}, {displayName(user)}.{" "}
            {needsCount > 0 && filter !== "needs" && (
              <button type="button" className={styles.subLink} onClick={() => setFilter("needs")}>Show only these</button>
            )}
          </p>
        </div>
        <div className={styles.headActions}>
          <button type="button" className={styles.help} aria-label="Help and feedback" title="Help and feedback" onClick={() => setSupportOpen(true)}>
            <LifeBuoy size={20} aria-hidden />
          </button>
          <ComposeLink />
        </div>
      </header>

      <div className={styles.layout}>
        <div className={styles.main}>
          <Toolbar>
            <SearchBar value={query} onChange={setQuery} />
            <FilterTabs label="Filter mail" options={filters} value={filter} onChange={setFilter} />
          </Toolbar>

          {loading ? (
            <TicketListSkeleton />
          ) : visible.length === 0 ? (
            <EmptyState
              icon={<Inbox size={24} />}
              title={emptyCopy.title}
              description={emptyCopy.description}
              action={query ? <Button variant="secondary" onClick={() => setQuery("")}>Clear search</Button> : undefined}
            />
          ) : (
            <>
              {waiting.length > 0 && (
                <TicketGroup title="Needs your reply" count={waiting.length}>
                  <TicketList label="Needs your reply">
                    {waiting.map((t) => <TicketCard key={t.id} t={t} />)}
                  </TicketList>
                </TicketGroup>
              )}
              {rest.length > 0 && (
                <TicketGroup title={waiting.length > 0 ? "Earlier" : "Inbox"}>
                  <TicketList label={waiting.length > 0 ? "Earlier" : "Inbox"}>
                    {rest.map((t) => (t.category === "support" ? <TicketCard key={t.id} t={t} /> : <TicketRow key={t.id} t={t} />))}
                  </TicketList>
                </TicketGroup>
              )}
            </>
          )}
        </div>

        <aside className={styles.rail} aria-label="Your address and what Mailroom handled">
          <section className={styles.card}>
            <h2 className={styles.cardTitle}>Your Mailroom address</h2>
            {address ? (
              <div className={styles.address}>
                <code>{address}</code>
                <Button variant="secondary" size="sm" onClick={copy} aria-label={copied ? "Address copied" : "Copy address"}>
                  {copied ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />}
                  {copied ? "Copied" : "Copy"}
                </Button>
              </div>
            ) : (
              !profileLoading && (
                <p className={styles.addressEmpty}>
                  <Mail size={16} aria-hidden /> Not set up yet. Choose a username in Settings.
                </p>
              )
            )}
            <span className="sr-only" role="status">{copied ? "Address copied" : ""}</span>
          </section>

          <section className={`${styles.card} ${styles.handled}`}>
            <span className={styles.handledIcon}><ShieldCheck size={20} aria-hidden /></span>
            <div className={styles.handledText}>
              <strong>Handled for you</strong>
              <span>{promoCount} newsletters and promotions filed away</span>
            </div>
            {promoCount > 0 && (
              <Link to="/other" className={styles.handledLink}>
                Review <ChevronRight size={16} aria-hidden />
              </Link>
            )}
          </section>
        </aside>
      </div>

      <SupportSheet open={supportOpen} onClose={() => setSupportOpen(false)} />
    </div>
  );
}
