import { useEffect, useState } from "react";
import { applyAppearance, isFirstRun, loadSettings, saveSettings, type Settings } from "../../lib/settings";
import { themes } from "../settings/themeOptions";

type Theme = Settings["theme"];

/** The few looks worth offering on day one. Everything else stays in Settings. */
const CHOICES: Theme[] = ["navy", "windows", "mailroom"];

/**
 * One-time "pick your vibe" sheet on a device with no saved settings. It asks nothing about the
 * person and stores nothing but the theme id. Navy & Gold is pre-selected; a device that asks for
 * more contrast gets Daylight pre-selected instead. Tapping a look previews it straight away.
 */
export default function VibeSheet() {
  const [open, setOpen] = useState(() => isFirstRun());
  const wantsContrast = window.matchMedia("(prefers-contrast: more)").matches;
  const options = wantsContrast ? (["daylight", ...CHOICES] as Theme[]) : CHOICES;
  const [picked, setPicked] = useState<Theme>(wantsContrast ? "daylight" : "navy");

  useEffect(() => {
    if (open) applyAppearance({ ...loadSettings(), theme: picked });
  }, [open, picked]);

  if (!open) return null;

  const done = () => {
    saveSettings({ ...loadSettings(), theme: picked });
    setOpen(false);
  };

  return (
    <div className="vibe-backdrop" role="dialog" aria-modal="true" aria-labelledby="vibe-title">
      <div className="vibe-sheet">
        <h2 id="vibe-title">How do you like your app to feel?</h2>
        <p className="muted">Tap one to preview it. You can change it any time in Settings.</p>
        <div className="vibe-grid" role="radiogroup" aria-label="Look">
          {options.map((v) => {
            const t = themes.find((x) => x.value === v);
            if (!t) return null;
            return (
              <button key={v} type="button" role="radio" aria-checked={picked === v} className="theme-opt" onClick={() => setPicked(v)}>
                <span className="theme-sw" aria-hidden>
                  {t.swatch.map((c) => <i key={c} style={{ background: c }} />)}
                </span>
                <span className="theme-name">
                  <strong>{t.label}</strong>
                  <span aria-hidden style={{ fontFamily: t.font }}>Aa</span>
                </span>
                <span className="theme-note">{t.note}</span>
              </button>
            );
          })}
        </div>
        <button type="button" className="btn btn-primary" onClick={done}>Continue</button>
      </div>
    </div>
  );
}
