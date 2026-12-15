import { useState } from "react";
import ComposeLink from "../components/tickets/ComposeLink";
import FilterTabs from "../components/tickets/FilterTabs";
import TicketCard from "../components/tickets/TicketCard";
import { TicketListSkeleton } from "../components/tickets/TicketSkeleton";
import SearchBar from "../components/ui/SearchBar";
import PageHeader, { PageStack, Toolbar } from "../components/ui/PageHeader";
import TicketList from "../components/tickets/TicketList";
import { EmptyState } from "@/components/arc/empty-state/empty-state";
import { LifeBuoy } from "lucide-react";
import { useThreads } from "../hooks/useThreads";
import { matchesQuery } from "../lib/search";
import type { Status } from "../mocks/data";

type Filter = "all" | Status;
const options: { value: Filter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "open", label: "Open" },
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
    <PageStack>
      <PageHeader title="Support and complaints" description="Your tickets with companies." actions={<ComposeLink />} />
      <Toolbar>
        <SearchBar value={query} onChange={setQuery} />
        <FilterTabs label="Filter tickets" options={options} value={filter} onChange={setFilter} />
      </Toolbar>
      {loading ? (
        <TicketListSkeleton />
      ) : list.length ? (
        <TicketList label="Tickets">
          {list.map((t) => <TicketCard key={t.id} t={t} />)}
        </TicketList>
      ) : (
        <EmptyState
          icon={<LifeBuoy size={24} />}
          title={query ? "No tickets match your search" : "No tickets yet"}
          description={query ? "Try a different company or subject." : "Replies from companies will appear here as they arrive."}
        />
      )}
    </PageStack>
  );
}
