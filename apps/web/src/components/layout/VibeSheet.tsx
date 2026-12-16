import { useEffect, useState } from "react";
import { applyAppearance, isFirstRun, loadSettings, saveSettings, type Settings } from "../../lib/settings";
import { themes } from "../settings/themeOptions";
import BottomSheet from "../ui/BottomSheet";

type Theme = Settings["theme"];

/** The few palettes worth offering on day one. Everything else stays in Settings. */
const CHOICES: Theme[] = ["navy", "light", "mailroom"];

/**
 * One-time "pick your colours" sheet on a device with no saved settings. It stores nothing but the theme id.
 * Navy & Gold is pre-selected; a device that asks for more contrast gets Daylight pre-selected instead.
 * Tapping a palette previews it straight away, and closing the sheet in any way keeps the choice.
 */
export default function VibeSheet() {
  const [open, setOpen] = useState(() => isFirstRun());
  const wantsContrast = window.matchMedia("(prefers-contrast: more)").matches;
  const options = wantsContrast ? (["daylight", ...CHOICES] as Theme[]) : CHOICES;
  const [picked, setPicked] = useState<Theme>(wantsContrast ? "daylight" : "navy");

  useEffect(() => {
    if (open) applyAppearance({ ...loadSettings(), theme: picked });
  }, [open, picked]);

  const done = () => {
    saveSettings({ ...loadSettings(), theme: picked });
    setOpen(false);
  };

  return (
    <BottomSheet
      open={open}
      onOpenChange={(next) => { if (!next) done(); }}
      title="Pick your colours"
      description="Tap one to preview it. The app looks the same in every palette. You can change it any time in Settings."
      detents={[0.66]}
    >
      <div className="vibe-grid" role="radiogroup" aria-label="Colours">
        {options.map((v) => {
          const t = themes.find((x) => x.value === v);
          if (!t) return null;
          return (
            <button key={v} type="button" role="radio" aria-checked={picked === v} className="theme-opt" onClick={() => setPicked(v)}>
              <span className="theme-sw" aria-hidden>
                {t.swatch.map((c) => <i key={c} style={{ background: c }} />)}
              </span>
              <span className="theme-name"><strong>{t.label}</strong></span>
              <span className="theme-note">{t.note}</span>
            </button>
          );
        })}
      </div>
      <button type="button" className="btn btn-primary vibe-done" onClick={done}>Continue</button>
    </BottomSheet>
  );
}
