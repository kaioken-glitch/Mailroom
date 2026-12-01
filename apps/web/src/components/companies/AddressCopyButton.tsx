import { Check, Copy } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { copyText } from "../../lib/clipboard";

interface Props {
  text: string;
  label: string;
  variant?: "icon" | "full";
  onCopied?: () => void;
}

export default function AddressCopyButton({ text, label, variant = "icon", onCopied }: Props) {
  const [done, setDone] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const click = async () => {
    if (!(await copyText(text))) return;
    setDone(true);
    onCopied?.();
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setDone(false), 2000);
  };

  const Icon = done ? Check : Copy;
  return (
    <>
      {variant === "icon" ? (
        <button type="button" className={`icon-btn ${done ? "done" : ""}`} aria-label={label} title={label} onClick={click}>
          <Icon size={18} />
        </button>
      ) : (
        <button type="button" className="btn btn-primary" onClick={click}>
          <Icon size={16} /> {done ? "Copied" : "Copy address"}
        </button>
      )}
      <span className="sr-only" role="status">{done ? "Address copied" : ""}</span>
    </>
  );
}