import { Search, X } from "lucide-react";

interface Props {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

export default function SearchBar({ value, onChange, placeholder = "Search sender, subject or message" }: Props) {
  return (
    <label className="mail-search">
      <Search size={18} aria-hidden />
      <input
        type="search"
        value={value}
        placeholder={placeholder}
        aria-label="Search mail"
        onChange={(e) => onChange(e.target.value)}
      />
      {value && (
        <button type="button" className="mail-search-clear" aria-label="Clear search" onClick={() => onChange("")}>
          <X size={16} aria-hidden />
        </button>
      )}
    </label>
  );
}
