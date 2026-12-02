import { useState } from "react";
import FilterTabs from "../components/tickets/FilterTabs";
import TicketCard from "../components/tickets/TicketCard";
import { TicketListSkeleton } from "../components/tickets/TicketSkeleton";
import { useThreads } from "../hooks/useThreads";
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
  const list = tickets.filter(
    (t) => t.category === "support" && (filter === "all" || t.status === filter),
  );

  return (
    <div className="page">
      <header className="page-title">
        <h1>Support &amp; Complaints</h1>
        <p className="muted">Your tickets with companies</p>
      </header>
      <FilterTabs options={options} value={filter} onChange={setFilter} />
      {loading ? (
        <TicketListSkeleton />
      ) : list.length ? (
        <div className="inbox">
          {list.map((t) => <TicketCard key={t.id} t={t} />)}
        </div>
      ) : (
        <p className="muted empty">No tickets here yet. Replies from companies will appear as they arrive.</p>
      )}
    </div>
  );
}