import { useState } from "react";
import FilterTabs from "../components/tickets/FilterTabs";
import TicketRow from "../components/tickets/TicketRow";
import { RowListSkeleton } from "../components/tickets/TicketSkeleton";
import { useThreads } from "../hooks/useThreads";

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
  const list = tickets.filter(
    (t) => (t.category === "security" || t.category === "promo") && (filter === "all" || t.category === filter),
  );

  return (
    <div className="page">
      <header className="page-title">
        <h1>Security &amp; Promotions</h1>
        <p className="muted">Login codes, password resets, newsletters and offers. Security mail is also sent to your personal email.</p>
      </header>
      <FilterTabs options={options} value={filter} onChange={setFilter} />
      {loading ? (
        <RowListSkeleton />
      ) : list.length ? (
        <ul className="rows">
          {list.map((t) => <TicketRow key={t.id} t={t} />)}
        </ul>
      ) : (
        <p className="muted empty">Nothing here yet.</p>
      )}
    </div>
  );
}
