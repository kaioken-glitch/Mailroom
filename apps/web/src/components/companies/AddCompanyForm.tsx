import { useState } from "react";
import { usesOptions } from "../../lib/companyOptions";
import type { Company, Uses } from "../../mocks/data";
import Select from "../ui/Select";

function cleanDomain(input: string) {
  return input.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0];
}

interface Props {
  onAdd: (company: Omit<Company, "id">) => void;
  onCancel: () => void;
}

export default function AddCompanyForm({ onAdd, onCancel }: Props) {
  const [name, setName] = useState("");
  const [domain, setDomain] = useState("");
  const [uses, setUses] = useState<Uses>("support-updates");
  const [error, setError] = useState("");

  const submit = () => {
    const d = cleanDomain(domain);
    if (!name.trim()) return setError("Enter the company name.");
    if (!d.includes(".")) return setError("Enter the company website, for example jumia.co.ke.");
    onAdd({ name: name.trim(), domain: d, uses, notify: "default", retention: "default", usePersonal: false });
  };

  return (
    <div className="add-form">
      <div className="form-grid">
        <label className="form-label">
          Company name
          <input className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="Jumia" />
        </label>
        <label className="form-label">
          Website
          <input className="field" value={domain} onChange={(e) => setDomain(e.target.value)} placeholder="jumia.co.ke" />
        </label>
        <label className="form-label">
          Use Mailroom for
          <Select value={uses} options={usesOptions} onChange={setUses} label="Use Mailroom for" />
        </label>
      </div>
      <p className="muted">Mailroom matches incoming mail to this company by its website domain.</p>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="form-actions">
        <button className="btn btn-ghost" onClick={onCancel}>Cancel</button>
        <button className="btn btn-primary" onClick={submit}>Add company</button>
      </div>
    </div>
  );
}