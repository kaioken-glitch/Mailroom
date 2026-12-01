import { useId, useMemo, useState } from "react";
import { searchDirectory, type DirectoryEntry } from "../../lib/directory";
import Avatar from "../ui/Avatar";

interface Props {
  id: string;
  value: string;
  entries: DirectoryEntry[];
  taken: Set<string>;
  onChange: (name: string) => void;
  onPick: (entry: DirectoryEntry) => void;
}

/** Name field that suggests known companies as you type and fills in their website. */
export default function CompanyPicker({ id, value, entries, taken, onChange, onPick }: Props) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const results = useMemo(() => (open ? searchDirectory(entries, value, taken) : []), [open, entries, value, taken]);
  const showing = open && results.length > 0;

  const pick = (e: DirectoryEntry) => {
    onPick(e);
    setOpen(false);
  };

  const onKeyDown = (ev: React.KeyboardEvent<HTMLInputElement>) => {
    if (ev.key === "Escape") return setOpen(false);
    if (!showing) return;
    if (ev.key === "ArrowDown") {
      ev.preventDefault();
      setActive((a) => (a + 1) % results.length);
    } else if (ev.key === "ArrowUp") {
      ev.preventDefault();
      setActive((a) => (a - 1 + results.length) % results.length);
    } else if (ev.key === "Enter") {
      ev.preventDefault();
      pick(results[active] ?? results[0]);
    }
  };

  return (
    <div className="picker">
      <input
        id={id}
        className="field"
        value={value}
        placeholder="Start typing, e.g. Safaricom"
        autoComplete="off"
        role="combobox"
        aria-expanded={showing}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showing ? `${listId}-${active}` : undefined}
        onChange={(e) => {
          onChange(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
      />
      {showing && (
        <ul className="picker-list" role="listbox" id={listId}>
          {results.map((r, i) => (
            <li
              key={r.domain}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              className="picker-opt"
              onMouseDown={(e) => {
                e.preventDefault(); // keep focus in the input
                pick(r);
              }}
              onMouseEnter={() => setActive(i)}
            >
              <Avatar name={r.name} size={28} />
              <span className="company-name">
                <strong>{r.name}</strong>
                <span className="muted">{r.domain}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}