import { useState } from "react";
import FilterTabs from "../components/tickets/FilterTabs";
import TicketRow from "../components/tickets/TicketRow";
import { RowListSkeleton } from "../components/tickets/TicketSkeleton";
import { useThreads } from "../hooks/useThreads";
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
  const list = tickets.filter(
    (t) => t.category === "updates" && (filter === "all" || t.kind === filter),
  );

  return (
    <div className="page">
      <header className="page-title">
        <h1>Updates &amp; Tracking</h1>
        <p className="muted">Orders, billing and notices from your companies</p>
      </header>
      <FilterTabs options={options} value={filter} onChange={setFilter} />
      {loading ? (
        <RowListSkeleton />
      ) : list.length ? (
        <ul className="rows">
          {list.map((t) => <TicketRow key={t.id} t={t} />)}
        </ul>
      ) : (
        <p className="muted empty">No updates in this category yet.</p>
      )}
    </div>
  );
}