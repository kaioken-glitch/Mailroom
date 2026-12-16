import { useId, useState } from "react";
import { usesOptions } from "../../lib/companyOptions";
import type { DirectoryEntry } from "../../lib/directory";
import type { Uses } from "../../mocks/data";
import Select from "../ui/Select";
import CompanyPicker from "./CompanyPicker";

function cleanDomain(input: string) {
  return input.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0];
}

interface Props {
  entries: DirectoryEntry[];
  taken: Set<string>;
  onAdd: (company: { name: string; domain: string; uses: Uses }) => void;
  onCancel: () => void;
}

export default function AddCompanyForm({ entries, taken, onAdd, onCancel }: Props) {
  const nameId = useId();
  const domainId = useId();
  const [name, setName] = useState("");
  const [domain, setDomain] = useState("");
  const [matched, setMatched] = useState(false);
  const [uses, setUses] = useState<Uses>("support-updates");
  const [error, setError] = useState("");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const d = cleanDomain(domain);
    if (!name.trim()) return setError("Enter the company name.");
    if (!d.includes(".")) return setError("Enter the company website, for example jumia.co.ke.");
    if (taken.has(d)) return setError(`${d} is already in your list.`);
    onAdd({ name: name.trim(), domain: d, uses });
  };

  return (
    <form className="add-form" onSubmit={submit} noValidate>
      <div className="form-grid">
        <div className="form-label">
          <label htmlFor={nameId}>Company name</label>
          <CompanyPicker
            id={nameId}
            value={name}
            entries={entries}
            taken={taken}
            onChange={(v) => {
              setName(v);
              setMatched(false);
              setError("");
            }}
            onPick={(entry) => {
              setName(entry.name);
              setDomain(entry.domain);
              setMatched(true);
              setError("");
            }}
          />
        </div>
        <div className="form-label">
          <label htmlFor={domainId}>Website</label>
          <input
            id={domainId}
            className="field"
            value={domain}
            onChange={(e) => {
              setDomain(e.target.value);
              setMatched(false);
              setError("");
            }}
            placeholder="jumia.co.ke"
            inputMode="url"
            autoCapitalize="none"
            autoCorrect="off"
          />
        </div>
        <label className="form-label">
          Use Mailroom for
          <Select value={uses} options={usesOptions} onChange={setUses} label="Use Mailroom for" align="start" />
        </label>
      </div>
      <p className="muted">
        {matched
          ? `Website filled in for you. Mail from ${cleanDomain(domain)} will be filed under ${name}.`
          : "Mailroom files incoming mail under a company by its website, so check this is the one they email from."}
      </p>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="form-actions">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancel</button>
        <button type="submit" className="btn btn-primary">Add company</button>
      </div>
    </form>
  );
}