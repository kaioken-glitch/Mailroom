import { useState } from "react";
import { Plus } from "lucide-react";
import AddCompanyForm from "../components/companies/AddCompanyForm";
import CompanyRow from "../components/companies/CompanyRow";
import { companies, tickets, type Company } from "../mocks/data";
import { useAuth } from "../hooks/useAuth";
import { appAddress } from "../lib/user";

const openCount = (c: Company) =>
  tickets.filter((t) => t.company === c.name && t.status === "open").length;

export default function Companies() {
  const { user } = useAuth();
  const username = user?.email?.split("@")[0];
  const emails = {
    personal: user?.email ?? "your personal email",
    app: appAddress(username) ?? "your Mailroom address",
  };
  const [list, setList] = useState<Company[]>(companies);
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);

  const shown = list
    .filter((c) => `${c.name} ${c.domain}`.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => openCount(b) - openCount(a) || a.name.localeCompare(b.name));

  const patch = (id: string, p: Partial<Company>) =>
    setList((l) => l.map((c) => (c.id === id ? { ...c, ...p } : c)));

  const add = (c: Omit<Company, "id">) => {
    const id = crypto.randomUUID();
    setList((l) => [{ id, ...c }, ...l]);
    setOpenId(id);
    setAdding(false);
  };

  const remove = (c: Company) => {
    if (!window.confirm(`Remove ${c.name}?`)) return;
    setList((l) => l.filter((x) => x.id !== c.id));
  };

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Companies</h1>
          <p className="muted">Tell Mailroom who has your address, and see which email to use for each.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setAdding(true)}>
          <Plus size={16} /> Add company
        </button>
      </header>

      {adding && <AddCompanyForm onAdd={add} onCancel={() => setAdding(false)} />}

      <input
        type="search"
        className="field"
        placeholder="Search companies"
        aria-label="Search companies"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />

      {shown.length ? (
        <ul className="company-list">
          {shown.map((c) => (
            <CompanyRow
              key={c.id}
              company={c}
              emails={emails}
              openTickets={openCount(c)}
              expanded={openId === c.id}
              onToggle={() => setOpenId(openId === c.id ? null : c.id)}
              onChange={(p) => patch(c.id, p)}
              onRemove={() => remove(c)}
            />
          ))}
        </ul>
      ) : (
        <p className="muted empty">
          {list.length ? "No companies match your search." : "No companies yet. Add the first one you plan to give your Mailroom address to."}
        </p>
      )}
    </div>
  );
}
