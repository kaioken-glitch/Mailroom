import { useState } from "react";
import ComposeLink from "../components/tickets/ComposeLink";
import FilterTabs from "../components/tickets/FilterTabs";
import TicketRow from "../components/tickets/TicketRow";
import { RowListSkeleton } from "../components/tickets/TicketSkeleton";
import SearchBar from "../components/ui/SearchBar";
import { useThreads } from "../hooks/useThreads";
import { matchesQuery } from "../lib/search";
import type { Kind } from "../mocks/data";

type Filter = "all" | Kind;
const options: { value: Filter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "orders", label: "Orders" },
  { value: "billing", label: "Billing" },
  { value: "account", label: "Account notices" },
];

export default function UpdatesTracking() {
  const { tickets, loading } = useThreads();
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const list = tickets.filter(
    (t) => t.category === "updates" && (filter === "all" || t.kind === filter) && matchesQuery(t, query),
  );

  return (
    <div className="page mail-page">
      <header className="page-title">
        <h1>Updates &amp; Tracking</h1>
        <p className="muted">Orders, billing and notices from your companies</p>
        <ComposeLink />
      </header>
      <div className="mail-toolbar">
        <SearchBar value={query} onChange={setQuery} />
        <FilterTabs options={options} value={filter} onChange={setFilter} />
      </div>
      {loading ? (
        <RowListSkeleton />
      ) : list.length ? (
        <ul className="mail-list">
          {list.map((t) => <TicketRow key={t.id} t={t} />)}
        </ul>
      ) : (
        <p className="muted empty">{query ? "No updates match your search." : "No updates in this category yet."}</p>
      )}
    </div>
  );
}
