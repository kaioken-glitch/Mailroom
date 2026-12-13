import { useEffect, useState } from "react";
import type { ReactNode } from "react";

interface Content {
  icon?: ReactNode;
  title: string;
  action?: { label: string; onClick: () => void };
}

interface Props extends Content {
  open: boolean;
}

/** How long the shrink-back animation runs before the pill leaves the page. Keep in step with principles.css. */
const EXIT_MS = 320;

/**
 * Alerts grow out of a pill and shrink back into it, instead of popping in.
 * The pill sits at the top centre, under the status bar, like the iPhone island.
 * While it closes it keeps showing the text it had, so the words don't vanish mid-animation.
 */
export default function Island({ open, icon, title, action }: Props) {
  const live: Content = { icon, title, action };
  const [held, setHeld] = useState<Content | null>(open ? live : null);
  const [mounted, setMounted] = useState(open);

  // Adjusted while rendering (not in an effect) so the first frame already has the right content.
  if (open) {
    if (!mounted) setMounted(true);
    if (held === null || held.title !== title || held.action?.label !== action?.label) setHeld(live);
  }

  useEffect(() => {
    if (open) return;
    const t = window.setTimeout(() => setMounted(false), EXIT_MS);
    return () => window.clearTimeout(t);
  }, [open]);

  if (!mounted || !held) return null;
  const c = open ? live : held;

  return (
    <div className="island" role="status" aria-live="polite" data-state={open ? "open" : "closing"}>
      <div className="island-body">
        {c.icon && (
          <span className="island-ico" aria-hidden>
            {c.icon}
          </span>
        )}
        <span className="island-text">{c.title}</span>
        {c.action && (
          <button
            type="button"
            className="island-action"
            onClick={c.action.onClick}
            disabled={!open}
            tabIndex={open ? 0 : -1}
          >
            {c.action.label}
          </button>
        )}
      </div>
    </div>
  );
}
