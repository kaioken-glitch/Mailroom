import { ChevronDown } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { notifyOptions, retentionOptions, usesOptions } from "../../lib/companyOptions";
import type { Company, Uses } from "../../mocks/data";
import SettingRow from "../settings/SettingsRow";
import Avatar from "../ui/Avatar";
import Select from "../ui/Select";
import Toggle from "../ui/Toggle";
import AddressCopyButton from "./AddressCopyButton";

const landsHere: Record<Uses, string> = {
  "support-updates": "Support tickets and order updates will land here.",
  support: "Support tickets will land here.",
  newsletters: "Newsletters and promotions will land here.",
};

/** One status per row, most urgent first, so the list stays quiet. */
function statusOf(c: Company, open: number, mail: number) {
  if (open > 0) return { text: `${open} open`, tone: "open" };
  if (c.usePersonal) return { text: "Personal email", tone: "quiet" };
  if (c.notify === "muted") return { text: "Muted", tone: "quiet" };
  if (mail === 0) return { text: "No mail yet", tone: "quiet" };
  return null;
}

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
  const panelId = useId();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const status = statusOf(company, openTickets, mailCount);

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
          {status && <span className={`badge tone-${status.tone}`}>{status.text}</span>}
          <ChevronDown size={18} className={`chev ${expanded ? "up" : ""}`} />
        </button>
        {!company.usePersonal && (
          <AddressCopyButton text={emails.app} label={`Copy your Mailroom address for ${company.name}`} onCopied={onCopied} />
        )}
      </div>

      {expanded && (
        <div className="company-body">
          {company.usePersonal ? (
            <div className="setup">
              <p className="setup-title">Using your personal email for {company.name}</p>
              <p className="muted">Everything stays on {emails.personal}. Mailroom won't see its mail.</p>
              <div>
                <button className="btn btn-ghost" onClick={() => onChange({ usePersonal: false })}>
                  Use my Mailroom address instead
                </button>
              </div>
            </div>
          ) : (
            <div className={`setup ${isNew ? "is-new" : ""}`}>
              <p className="setup-title">{isNew ? `Use this address on ${company.name}` : `Your address for ${company.name}`}</p>
              <p className="muted">
                {landsHere[company.uses]} Keep logins and verification codes on your personal email.
              </p>
              <div className="address">
                <code>{emails.app}</code>
                <AddressCopyButton variant="full" text={emails.app} label="Copy address" onCopied={onCopied} />
              </div>
            </div>
          )}

          <button
            className="settings-toggle"
            aria-expanded={settingsOpen}
            aria-controls={panelId}
            onClick={() => setSettingsOpen((o) => !o)}
          >
            Settings <ChevronDown size={16} className={`chev ${settingsOpen ? "up" : ""}`} />
          </button>

          {settingsOpen && (
            <div className="settings-card" id={panelId}>
              {!company.usePersonal && (
                <SettingRow title="Use Mailroom for">
                  <Select value={company.uses} options={usesOptions} onChange={(v) => onChange({ uses: v })} label="Use Mailroom for" />
                </SettingRow>
              )}
              <SettingRow title="Notifications">
                <Select value={company.notify} options={notifyOptions} onChange={(v) => onChange({ notify: v })} label="Notifications" />
              </SettingRow>
              {!company.usePersonal && company.uses !== "support" && (
                <SettingRow title="Promotional mail" hint="How long to keep its newsletters">
                  <Select value={company.retention} options={retentionOptions} onChange={(v) => onChange({ retention: v })} label="Promotional mail" />
                </SettingRow>
              )}
              <SettingRow title="This site won't accept my address" hint="Use your personal email for it instead">
                <Toggle checked={company.usePersonal} onChange={(v) => onChange({ usePersonal: v })} label="This site won't accept my address" />
              </SettingRow>
              <div className="settings-foot">
                <button className="link-danger" onClick={onRemove}>Remove {company.name}</button>
              </div>
            </div>
          )}
        </div>
      )}
    </li>
  );
}