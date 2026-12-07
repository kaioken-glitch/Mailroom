import { useState } from "react";
import FilterTabs from "../components/tickets/FilterTabs";
import TicketRow from "../components/tickets/TicketRow";
import { RowListSkeleton } from "../components/tickets/TicketSkeleton";
import SearchBar from "../components/ui/SearchBar";
import { useThreads } from "../hooks/useThreads";
import { matchesQuery } from "../lib/search";

type Filter = "all" | "security" | "promo";
const options: { value: Filter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "security", label: "Security" },
  { value: "promo", label: "Promotions" },
];

/** Mail Mailroom handles on its own: login codes and resets, newsletters and offers. Nothing here needs a reply. */
export default function Other() {
  const { tickets, loading } = useThreads();
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const list = tickets.filter(
    (t) =>
      (t.category === "security" || t.category === "promo") &&
      (filter === "all" || t.category === filter) &&
      matchesQuery(t, query),
  );

  return (
    <div className="page mail-page">
      <header className="page-title">
        <h1>Security &amp; Promotions</h1>
        <p className="muted">Login codes, password resets, newsletters and offers. Security mail is also sent to your personal email.</p>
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
        <p className="muted empty">{query ? "No mail matches your search." : "Nothing here yet."}</p>
      )}
    </div>
  );
}
