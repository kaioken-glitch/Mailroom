import { useState } from "react";
import FilterTabs from "../components/tickets/FilterTabs";
import TicketRow from "../components/tickets/TicketRow";
import { RowListSkeleton } from "../components/tickets/TicketSkeleton";
import SearchBar from "../components/ui/SearchBar";
import PageHeader, { PageStack, Toolbar } from "../components/ui/PageHeader";
import TicketList from "../components/tickets/TicketList";
import { EmptyState } from "@/components/arc/empty-state/empty-state";
import { ShieldCheck } from "lucide-react";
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
    <PageStack>
      <PageHeader
        title="Security and promotions"
        description="Login codes, password resets, newsletters and offers. Security mail is also sent to your personal email."
      />
      <Toolbar>
        <SearchBar value={query} onChange={setQuery} />
        <FilterTabs label="Filter filtered mail" options={options} value={filter} onChange={setFilter} />
      </Toolbar>
      {loading ? (
        <RowListSkeleton />
      ) : list.length ? (
        <TicketList label="Security and promotions">
          {list.map((t) => <TicketRow key={t.id} t={t} />)}
        </TicketList>
      ) : (
        <EmptyState
          icon={<ShieldCheck size={24} />}
          title={query ? "No mail matches your search" : "Nothing filtered yet"}
          description={query ? "Try a different sender or subject." : "Codes, resets, newsletters and offers land here, handled for you."}
        />
      )}
    </PageStack>
  );
}
