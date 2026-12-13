import { useState } from "react";
import type { Settings } from "../../lib/settings";

type Theme = Settings["theme"];

const THEMES: { id: Theme; label: string; swatches: [string, string, string] }[] = [
  { id: "system",         label: "System",         swatches: ["#f4f6fb", "#0a0f1f", "#2b4fd8"] },
  { id: "mint",           label: "Mint Glass",     swatches: ["#e8f3ef", "#2f6f5e", "#d9915f"] },
  { id: "navy",           label: "Navy & Gold",    swatches: ["#0b1226", "#e6b84d", "#8fb0ff"] },
  { id: "light",          label: "Light",          swatches: ["#f4f6fb", "#2b4fd8", "#7c4dff"] },
  { id: "dark",           label: "Dark",           swatches: ["#0a0f1f", "#7c9bff", "#b69cff"] },
  { id: "mailroom",       label: "Mailroom",       swatches: ["#e4d6b8", "#1f3a63", "#b4372b"] },
  { id: "blueprint",      label: "Blueprint",      swatches: ["#d6e4ff", "#0b4fd6", "#c2410c"] },
  { id: "daylight",       label: "Daylight",       swatches: ["#f3f3ee", "#121212", "#b45309"] },
  { id: "macos",          label: "macOS",          swatches: ["#edf1f7", "#1c63cc", "#7564d8"] },
  { id: "windows",        label: "Windows",        swatches: ["#f3f6fb", "#0067c0", "#744da9"] },
  { id: "apple-modern",   label: "Apple Modern",   swatches: ["#f5f5f7", "#007aff", "#5ac8fa"] },
  { id: "ocean-breeze",   label: "Ocean Breeze",   swatches: ["#e8f6ff", "#0b3d91", "#3ba7f2"] },
  { id: "earthy-minimal", label: "Earthy Minimal", swatches: ["#f8f6ee", "#2e3a2f", "#c96f4f"] },
  { id: "midnight-neon",  label: "Midnight Neon",  swatches: ["#0f172a", "#a78bfa", "#22d3ee"] },
];

/** The few looks worth showing first. The rest sit behind "More looks" so the grid is not a wall of 14. */
const FEATURED: Theme[] = ["system", "navy", "mint", "dark"];

export default function ThemePicker({
  value,
  onChange,
}: {
  value: Theme;
  onChange: (t: Theme) => void;
}) {
  const [more, setMore] = useState(false);
  // The current look always stays visible, even when it is not one of the featured four.
  const shown = more ? THEMES : THEMES.filter((t) => FEATURED.includes(t.id) || t.id === value);
  const hidden = THEMES.length - shown.length;

  return (
    <div className="theme-picker">
      <div className="theme-grid" role="radiogroup" aria-label="Theme">
        {shown.map((t) => (
          <button
            key={t.id}
            type="button"
            role="radio"
            aria-checked={value === t.id}
            className={`theme-card${value === t.id ? " is-active" : ""}`}
            onClick={() => onChange(t.id)}
          >
            <span className="theme-card__swatches" aria-hidden="true">
              {t.swatches.map((c) => (
                <i key={c} style={{ background: c }} />
              ))}
            </span>
            <span className="theme-card__label">{t.label}</span>
          </button>
        ))}
      </div>
      {(hidden > 0 || more) && (
        <button type="button" className="theme-more" aria-expanded={more} onClick={() => setMore((m) => !m)}>
          {more ? "Show fewer looks" : `More looks (${hidden})`}
        </button>
      )}
    </div>
  );
}
