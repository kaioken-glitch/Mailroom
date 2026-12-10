import { useState } from "react";
import ComposeLink from "../components/tickets/ComposeLink";
import FilterTabs from "../components/tickets/FilterTabs";
import TicketCard from "../components/tickets/TicketCard";
import { TicketListSkeleton } from "../components/tickets/TicketSkeleton";
import SearchBar from "../components/ui/SearchBar";
import { useThreads } from "../hooks/useThreads";
import { matchesQuery } from "../lib/search";
import type { Status } from "../mocks/data";

type Filter = "all" | Status;
const options: { value: Filter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "open", label: "Open / Active" },
  { value: "resolved", label: "Resolved" },
];

export default function SupportComplaints() {
  const { tickets, loading } = useThreads();
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const list = tickets.filter(
    (t) => t.category === "support" && (filter === "all" || t.status === filter) && matchesQuery(t, query),
  );

  return (
    <div className="page mail-page">
      <header className="page-title">
        <h1>Support &amp; Complaints</h1>
        <p className="muted">Your tickets with companies</p>
        <ComposeLink />
      </header>
      <div className="mail-toolbar">
        <SearchBar value={query} onChange={setQuery} />
        <FilterTabs options={options} value={filter} onChange={setFilter} />
      </div>
      {loading ? (
        <TicketListSkeleton />
      ) : list.length ? (
        <div className="mail-list">
          {list.map((t) => <TicketCard key={t.id} t={t} />)}
        </div>
      ) : (
        <p className="muted empty">
          {query ? "No tickets match your search." : "No tickets here yet. Replies from companies will appear as they arrive."}
        </p>
      )}
    </div>
  );
}
