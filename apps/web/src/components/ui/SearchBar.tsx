import { useEffect, useRef } from "react";
import { Search, X } from "lucide-react";
import styles from "./searchbar.module.css";

interface Props {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  /** Press "/" anywhere on the page to jump here (desktop mail habit). */
  shortcut?: boolean;
}

export default function SearchBar({ value, onChange, placeholder = "Search sender, subject or message", shortcut = true }: Props) {
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!shortcut) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      const el = document.activeElement as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable)) return;
      e.preventDefault();
      ref.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [shortcut]);

  return (
    <label className={styles.search}>
      <Search size={18} aria-hidden className={styles.icon} />
      <input
        ref={ref}
        type="search"
        value={value}
        placeholder={placeholder}
        aria-label="Search mail"
        enterKeyHint="search"
        autoComplete="off"
        onChange={(e) => onChange(e.target.value)}
      />
      {value ? (
        <button type="button" className={styles.clear} aria-label="Clear search" onClick={() => { onChange(""); ref.current?.focus(); }}>
          <X size={16} aria-hidden />
        </button>
      ) : (
        shortcut && <kbd className={styles.kbd} aria-hidden>/</kbd>
      )}
    </label>
  );
}
