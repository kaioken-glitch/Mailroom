import { ChevronDown } from "lucide-react";
import { useEffect, useRef } from "react";
import { notifyOptions, retentionOptions, usesOptions } from "../../lib/companyOptions";
import type { Company } from "../../mocks/data";
import SettingRow from "../settings/SettingsRow";
import Avatar from "../ui/Avatar";
import Select from "../ui/Select";
import Toggle from "../ui/Toggle";
import SlotGuide from "./SlotGuide";
import AddressCopyButton from "./AddressCopyButton";

interface Props {
  company: Company;
  emails: { personal: string; app: string };
  openTickets: number;
  mailCount: number;
  isNew: boolean;
  expanded: boolean;
  onToggle: () => void;
  onChange: (patch: Partial<Company>) => void;
  onRemove: () => void;
  onCopied: () => void;
}

export default function CompanyRow({
  company, emails, openTickets, mailCount, isNew, expanded, onToggle, onChange, onRemove, onCopied,
}: Props) {
  const ref = useRef<HTMLLIElement>(null);

  useEffect(() => {
    if (!isNew) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    ref.current?.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "nearest" });
  }, [isNew]);

  return (
    <li ref={ref} className={`company ${isNew ? "is-new" : ""}`}>
      <div className="company-top">
        <button className="company-head" aria-expanded={expanded} onClick={onToggle}>
          <Avatar name={company.name} />
          <span className="company-name">
            <strong>{company.name}</strong>
            <span className="muted">{company.domain}</span>
          </span>
          {openTickets > 0 && (
            <span className="badge" style={{ color: "var(--open-fg)", background: "var(--open-bg)" }}>
              {openTickets} open
            </span>
          )}
          {mailCount === 0 && !company.usePersonal && <span className="badge muted-badge">No mail yet</span>}
          {company.notify === "muted" && <span className="badge muted-badge">Muted</span>}
          {company.usePersonal && <span className="badge muted-badge">Personal email</span>}
          <ChevronDown size={18} className={`chev ${expanded ? "up" : ""}`} />
        </button>
        {!company.usePersonal && (
          <AddressCopyButton text={emails.app} label={`Copy your Mailroom address for ${company.name}`} onCopied={onCopied} />
        )}
      </div>

      {expanded && (
        <div className="company-body">
          {!company.usePersonal && (
            <div className={`address-block ${isNew ? "is-new" : ""}`}>
              <p>
                {isNew
                  ? `Next step: use this address when you sign up or update your details on ${company.name}'s site.`
                  : `Give ${company.name} this address for ${usesOptions.find((o) => o.value === company.uses)?.label.toLowerCase()}.`}
              </p>
              <div className="address">
                <code>{emails.app}</code>
                <AddressCopyButton variant="full" text={emails.app} label="Copy address" onCopied={onCopied} />
              </div>
            </div>
          )}
          <SlotGuide company={company} emails={emails} />
          <div className="settings-card">
            <SettingRow title="Use Mailroom for" hint="What you give this address to the company for" disabled={company.usePersonal}>
              <Select value={company.uses} options={usesOptions} onChange={(v) => onChange({ uses: v })} label="Use Mailroom for" />
            </SettingRow>
            <SettingRow title="Notifications" disabled={company.usePersonal}>
              <Select value={company.notify} options={notifyOptions} onChange={(v) => onChange({ notify: v })} label="Notifications" />
            </SettingRow>
            <SettingRow title="Promotional mail" hint="How long to keep its newsletters" disabled={company.usePersonal}>
              <Select value={company.retention} options={retentionOptions} onChange={(v) => onChange({ retention: v })} label="Promotional mail" />
            </SettingRow>
            <SettingRow title="Site rejected my Mailroom address" hint="Use your personal email for this company instead">
              <Toggle checked={company.usePersonal} onChange={(v) => onChange({ usePersonal: v })} label="Site rejected my Mailroom address" />
            </SettingRow>
            <SettingRow title="Remove company" hint="Mail from its domain will no longer be matched">
              <button className="btn btn-danger" onClick={onRemove}>Remove</button>
            </SettingRow>
          </div>
        </div>
      )}
    </li>
  );
}