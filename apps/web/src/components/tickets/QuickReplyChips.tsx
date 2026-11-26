import { loadSettings } from "../../lib/settings";

export default function QuickReplyChips({ onPick }: { onPick: (text: string) => void }) {
  const chips = loadSettings().quickReplies.split("\n").map((c) => c.trim()).filter(Boolean);
  return (
    <div className="chips">
      {chips.map((c) => (
        <button key={c} className="chip" onClick={() => onPick(c)}>{c}</button>
      ))}
    </div>
  );
}