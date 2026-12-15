import { useState } from "react";
import ComposeLink from "../components/tickets/ComposeLink";
import FilterTabs from "../components/tickets/FilterTabs";
import TicketRow from "../components/tickets/TicketRow";
import { RowListSkeleton } from "../components/tickets/TicketSkeleton";
import SearchBar from "../components/ui/SearchBar";
import PageHeader, { PageStack, Toolbar } from "../components/ui/PageHeader";
import TicketList from "../components/tickets/TicketList";
import { EmptyState } from "@/components/arc/empty-state/empty-state";
import { Bell } from "lucide-react";
import { useThreads } from "../hooks/useThreads";
import { matchesQuery } from "../lib/search";
import type { Kind } from "../mocks/data";

type Filter = "all" | Kind;
const options: { value: Filter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "orders", label: "Orders" },
  { value: "billing", label: "Billing" },
  { value: "account", label: "Account" },
];

export default function UpdatesTracking() {
  const { tickets, loading } = useThreads();
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const list = tickets.filter(
    (t) => t.category === "updates" && (filter === "all" || t.kind === filter) && matchesQuery(t, query),
  );

  return (
    <PageStack>
      <PageHeader title="Updates and tracking" description="Orders, billing and notices from your companies." actions={<ComposeLink />} />
      <Toolbar>
        <SearchBar value={query} onChange={setQuery} />
        <FilterTabs label="Filter updates" options={options} value={filter} onChange={setFilter} />
      </Toolbar>
      {loading ? (
        <RowListSkeleton />
      ) : list.length ? (
        <TicketList label="Updates">
          {list.map((t) => <TicketRow key={t.id} t={t} />)}
        </TicketList>
      ) : (
        <EmptyState
          icon={<Bell size={24} />}
          title={query ? "No updates match your search" : "No updates here yet"}
          description={query ? "Try a different company or subject." : "Order, billing and account notices will show up as they arrive."}
        />
      )}
    </PageStack>
  );
}
