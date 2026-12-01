import type { Settings } from "../../lib/settings";

type Theme = Settings["theme"];

const themes: { value: Theme; label: string; note: string; font: string; swatch: string[] }[] = [
  { value: "system", label: "Match system", note: "Follows your device", font: "Inter", swatch: ["#f4f6fb", "#2b4fd8", "#0a0f1f"] },
  { value: "light", label: "Light", note: "Clean and bright", font: "Inter", swatch: ["#f4f6fb", "#ffffff", "#2b4fd8"] },
  { value: "dark", label: "Dark", note: "Easy on the eyes", font: "Manrope", swatch: ["#0a0f1f", "#121a2f", "#7c9bff"] },
  { value: "mailroom", label: "Mailroom", note: "Postal kraft and navy", font: "Newsreader", swatch: ["#e4d6b8", "#16213a", "#b4372b"] },
  { value: "blueprint", label: "Blueprint", note: "Bold blue, drafting grid", font: "Lexend", swatch: ["#d6e4ff", "#0b3aa8", "#c2410c"] },
  { value: "daylight", label: "Daylight", note: "Highest legibility", font: "Atkinson Hyperlegible", swatch: ["#f3f3ee", "#121212", "#f5a300"] },
  { value: "macos", label: "macOS", note: "Liquid glass and floating navigation", font: "SF Pro Display", swatch: ["#e8edf5", "#ffffff", "#2878e5"] },
  { value: "windows", label: "Windows", note: "Fluent surfaces and system blue", font: "Segoe UI Variable", swatch: ["#f3f6fb", "#ffffff", "#0067c0"] },
];

export default function ThemePicker({ value, onChange }: { value: Theme; onChange: (v: Theme) => void }) {
  return (
    <div className="theme-grid" role="radiogroup" aria-label="Theme">
      {themes.map((t) => (
        <button
          key={t.value}
          type="button"
          role="radio"
          aria-checked={value === t.value}
          className="theme-opt"
          onClick={() => onChange(t.value)}
        >
          <span className="theme-sw" aria-hidden>
            {t.swatch.map((c) => <i key={c} style={{ background: c }} />)}
          </span>
          <span className="theme-name">
            <strong>{t.label}</strong>
            <span aria-hidden style={{ fontFamily: `"${t.font}", system-ui, sans-serif` }}>Aa</span>
          </span>
          <span className="theme-note">{t.note}</span>
        </button>
      ))}
    </div>
  );
}