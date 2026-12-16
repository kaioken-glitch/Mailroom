import { Check, X } from "lucide-react";
import type { SavedAccount } from "../../lib/accounts";
import { useCompanyAvatar } from "../../lib/companyAvatars";
import "./account.css";

/** Where a person's own photo is kept on this device. */
export const photoKey = (id: string) => `account:${id}`;

export function AccountFace({ id, name, size = 34 }: { id: string; name: string; size?: number }) {
  const photo = useCompanyAvatar(photoKey(id));
  return (
    <span className="acc-face" style={{ width: size, height: size, fontSize: size * 0.4 }} aria-hidden>
      {photo ? <img src={photo} alt="" /> : (name[0] ?? "?").toUpperCase()}
    </span>
  );
}

interface Props {
  accounts: SavedAccount[];
  activeId: string | null;
  onSwitch: (id: string) => void;
  onRemove?: (id: string) => void;
  numbered?: boolean;
}

export default function AccountList({ accounts, activeId, onSwitch, onRemove, numbered }: Props) {
  return (
    <ul className="acc-list">
      {accounts.map((a, i) => (
        <li key={a.id}>
          <button type="button" className="acc-row" aria-current={a.id === activeId || undefined} onClick={() => onSwitch(a.id)}>
            <AccountFace id={a.id} name={a.name} />
            <span className="acc-text"><strong>{a.name}</strong><span>{a.email}</span></span>
            {a.id === activeId ? <Check size={16} aria-label="Active" /> : numbered && <kbd>{i + 1}</kbd>}
          </button>
          {onRemove && a.id !== activeId && (
            <button type="button" className="acc-remove" onClick={() => onRemove(a.id)} aria-label={`Remove ${a.email}`}><X size={15} /></button>
          )}
        </li>
      ))}
    </ul>
  );
}
