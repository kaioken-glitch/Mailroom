import type { Settings } from "../../lib/settings";

type Theme = Settings["theme"] | "navy";

/** One typeface everywhere: themes only change colour. */
const INTER = '"Inter", system-ui, sans-serif';

export const themes: { value: Theme; label: string; note: string; font: string; swatch: string[] }[] = [
  { value: "navy", label: "Navy & Gold", note: "Default. Calm and easy to read at night", font: INTER, swatch: ["#0b1226", "#121b36", "#e6b84d"] },
  { value: "mint", label: "Mint Glass", note: "Soft green glass, light and airy", font: INTER, swatch: ["#e8f3ef", "#ffffff", "#2f6f5e"] },
  { value: "system", label: "Match system", note: "Follows your device", font: INTER, swatch: ["#f4f6fb", "#2b4fd8", "#0a0f1f"] },
  { value: "light", label: "Light", note: "Clean and bright", font: INTER, swatch: ["#f4f6fb", "#ffffff", "#2b4fd8"] },
  { value: "dark", label: "Dark", note: "Easy on the eyes", font: INTER, swatch: ["#0a0f1f", "#121a2f", "#7c9bff"] },
  { value: "mailroom", label: "Mailroom", note: "Warm kraft paper and navy", font: INTER, swatch: ["#e4d6b8", "#16213a", "#b4372b"] },
  { value: "blueprint", label: "Blueprint", note: "Bold blue and white", font: INTER, swatch: ["#d6e4ff", "#0b3aa8", "#c2410c"] },
  { value: "macos", label: "Frost", note: "Cool grey-blue, crisp", font: INTER, swatch: ["#bcd8ff", "#ffffff", "#0066d6"] },
  { value: "windows", label: "Azure", note: "Clear blue, soft surfaces", font: INTER, swatch: ["#f3f3f3", "#ffffff", "#0067c0"] },
  { value: "daylight", label: "Daylight", note: "Highest legibility", font: INTER, swatch: ["#f3f3ee", "#121212", "#f5a300"] },
];
