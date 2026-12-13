import { Building2, Plus, Search, Trash2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import AddCompanyForm from "../components/companies/AddCompanyForm";
import CompanyRow from "../components/companies/CompanyRow";
import Island from "../components/ui/Island";
import { useAuth } from "../hooks/useAuth";
import { usePersistentState } from "../hooks/usePersistentState";
import { loadDirectory, quickPicks, type DirectoryEntry } from "../lib/directory";
import { appAddress } from "../lib/user";
import { companies, tickets, type Company, type Uses } from "../mocks/data";

type Filter = "all" | "open" | "muted";

const openCount = (c: Company) => tickets.filter((t) => t.company === c.name && t.status === "open").length;
const mailCount = (c: Company) => tickets.filter((t) => t.company === c.name).length;

export default function Companies() {
  const { user } = useAuth();
  const username = user?.email?.split("@")[0];
  const emails = {
    personal: user?.email ?? "your personal email",
    app: appAddress(username) ?? "your Mailroom address",
  };

  const [list, setList] = usePersistentState<Company[]>("mailroom.companies", companies);
  const [entries, setEntries] = useState<DirectoryEntry[]>([]);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [adding, setAdding] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [newId, setNewId] = useState<string | null>(null);
  const [undo, setUndo] = useState<{ company: Company; index: number } | null>(null);
  const undoTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    let live = true;
    loadDirectory().then((e) => live && setEntries(e));
    return () => {
      live = false;
      window.clearTimeout(undoTimer.current);
    };
  }, []);

  const taken = useMemo(() => new Set(list.map((c) => c.domain)), [list]);
  const quick = useMemo(() => (list.length < 8 ? quickPicks(entries, taken) : []), [entries, taken, list.length]);

  const counts = {
    all: list.length,
    open: list.filter((c) => openCount(c) > 0).length,
    muted: list.filter((c) => c.notify === "muted").length,
  };
  const totalOpen = list.reduce((n, c) => n + openCount(c), 0);

  const q = query.trim().toLowerCase();
  const shown = list
    .filter((c) => `${c.name} ${c.domain}`.toLowerCase().includes(q))
    .filter((c) => (filter === "open" ? openCount(c) > 0 : filter === "muted" ? c.notify === "muted" : true))
    .sort((a, b) => openCount(b) - openCount(a) || a.name.localeCompare(b.name));

  const patch = (id: string, p: Partial<Company>) =>
    setList((l) => l.map((c) => (c.id === id ? { ...c, ...p } : c)));

  const add = (c: { name: string; domain: string; uses: Uses }) => {
    const id = crypto.randomUUID();
    setList((l) => [{ id, ...c, notify: "default", retention: "default", usePersonal: false }, ...l]);
    setQuery("");
    setFilter("all");
    setOpenId(id);
    setNewId(id);
    setAdding(false);
  };

  const remove = (c: Company) => {
    const index = list.findIndex((x) => x.id === c.id);
    setList((l) => l.filter((x) => x.id !== c.id));
    setOpenId(null);
    setUndo({ company: c, index });
    window.clearTimeout(undoTimer.current);
    undoTimer.current = window.setTimeout(() => setUndo(null), 6000);
  };

  const restore = () => {
    if (!undo) return;
    const { company, index } = undo;
    setList((l) => {
      const next = [...l];
      next.splice(Math.min(index, next.length), 0, company);
      return next;
    });
    setUndo(null);
    window.clearTimeout(undoTimer.current);
  };

  const quickAdd = (e: DirectoryEntry) => add({ name: e.name, domain: e.domain, uses: "support-updates" });

  const quickRow = quick.length > 0 && !adding && (
    <div className="quick">
      <span className="quick-label muted">Add in one tap</span>
      <div className="chips">
        {quick.map((e) => (
          <button key={e.domain} className="chip chip-add" onClick={() => quickAdd(e)}>
            <Plus size={14} /> {e.name}
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Companies</h1>
          <p className="muted">
            {list.length
              ? `${list.length} ${list.length === 1 ? "company" : "companies"}, ${totalOpen} open ${totalOpen === 1 ? "ticket" : "tickets"}`
              : "Tell Mailroom who has your address, and see which email to use for each."}
          </p>
        </div>
        {!adding && list.length > 0 && (
          <button className="btn btn-primary" onClick={() => setAdding(true)}>
            <Plus size={16} /> Add company
          </button>
        )}
      </header>

      {adding && <AddCompanyForm entries={entries} taken={taken} onAdd={add} onCancel={() => setAdding(false)} />}

      {list.length === 0 && !adding ? (
        <div className="empty-state">
          <Building2 size={28} className="muted" />
          <h2>Add the first company you'll give your address to</h2>
          <p className="muted">Mailroom files their support replies and order updates in one place, away from your personal inbox.</p>
          <button className="btn btn-primary" onClick={() => setAdding(true)}>
            <Plus size={16} /> Add company
          </button>
          {quickRow}
        </div>
      ) : (
        list.length > 0 && (
          <>
            {quickRow}
            <div className="toolbar">
              <div className="search">
                <Search size={18} aria-hidden />
                <input
                  type="search"
                  className="field"
                  placeholder="Search companies"
                  aria-label="Search companies"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
              <div className="filters" role="group" aria-label="Filter companies">
                {(
                  [
                    ["all", "All"],
                    ["open", "Open tickets"],
                    ["muted", "Muted"],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    className={`tab ${filter === key ? "active" : ""}`}
                    aria-pressed={filter === key}
                    onClick={() => setFilter(key)}
                  >
                    {label}
                    <span className="count">{counts[key]}</span>
                  </button>
                ))}
              </div>
            </div>

            {shown.length ? (
              <ul className="company-list">
                {shown.map((c) => (
                  <CompanyRow
                    key={c.id}
                    company={c}
                    emails={emails}
                    openTickets={openCount(c)}
                    mailCount={mailCount(c)}
                    isNew={newId === c.id}
                    expanded={openId === c.id}
                    onToggle={() => {
                      setOpenId(openId === c.id ? null : c.id);
                      if (newId === c.id) setNewId(null);
                    }}
                    onChange={(p) => patch(c.id, p)}
                    onRemove={() => remove(c)}
                    onCopied={() => newId === c.id && setNewId(null)}
                  />
                ))}
              </ul>
            ) : (
              <p className="muted empty">
                {query ? `No companies match "${query.trim()}".` : filter === "open" ? "No open tickets right now." : "No muted companies."}
              </p>
            )}
          </>
        )
      )}

      <Island
        open={undo !== null}
        icon={<Trash2 size={18} />}
        title={`Removed ${undo?.company.name ?? ""}`}
        action={undo ? { label: "Undo", onClick: restore } : undefined}
      />
    </div>
  );
}