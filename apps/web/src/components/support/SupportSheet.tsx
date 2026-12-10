import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { useLocation } from "react-router-dom";
import { Check, LifeBuoy, Send, X } from "lucide-react";
import { collectContext, KINDS, MAX_LENGTH, MIN_LENGTH, sendFeedback, type FeedbackKind } from "../../lib/feedback";

interface Props {
  open: boolean;
  onClose: () => void;
}

/** Report a problem or send feedback. Bugs and UI/UX problems also reach the developers. */
export default function SupportSheet({ open, onClose }: Props) {
  const { pathname } = useLocation();
  const [kind, setKind] = useState<FeedbackKind>("bug");
  const [message, setMessage] = useState("");
  const [details, setDetails] = useState(true);
  const [phase, setPhase] = useState<"editing" | "sending" | "sent">("editing");
  const [error, setError] = useState<string | null>(null);
  const [ref, setRef] = useState("");
  // One key per report: pressing Send twice, or retrying after a network error, never files it twice.
  const attempt = useRef(crypto.randomUUID());
  const box = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const t = window.setTimeout(() => box.current?.focus(), 30);
    return () => {
      document.removeEventListener("keydown", onKey);
      window.clearTimeout(t);
    };
  }, [open, onClose]);

  if (!open) return null;

  const trimmed = message.trim();
  const ready = trimmed.length >= MIN_LENGTH && phase !== "sending";

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!ready) return;
    setPhase("sending");
    setError(null);
    try {
      const res = await sendFeedback({
        kind,
        message: trimmed,
        idempotencyKey: attempt.current,
        ...(details ? { context: collectContext(pathname) } : {}),
      });
      setRef(res.ref);
      setPhase("sent");
    } catch (err) {
      setPhase("editing");
      setError(err instanceof Error ? err.message : "Couldn't send that. Try again.");
    }
  };

  const finish = () => {
    // A fresh key and an empty form for the next report.
    attempt.current = crypto.randomUUID();
    setMessage("");
    setKind("bug");
    setPhase("editing");
    setError(null);
    onClose();
  };

  return (
    <div className="vibe-backdrop" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && (phase === "sent" ? finish() : onClose())}>
      <div className="support-sheet replybox composer" role="dialog" aria-modal="true" aria-labelledby="support-title">
        <header className="composer-head">
          <h2 id="support-title" className="composer-title">
            <LifeBuoy size={18} aria-hidden /> {phase === "sent" ? "Thank you" : "Help and feedback"}
          </h2>
          <button type="button" className="support-close" aria-label="Close" onClick={phase === "sent" ? finish : onClose}>
            <X size={18} aria-hidden />
          </button>
        </header>

        {phase === "sent" ? (
          <div className="support-done">
            <span className="composer-done-icon" aria-hidden><Check size={22} /></span>
            <p><strong>We've got it.</strong> A person reads every report.</p>
            <p className="muted">Reference <code>{ref}</code>. If we need more detail we'll reply to your email.</p>
            <button type="button" className="btn btn-primary" onClick={finish}>Done</button>
          </div>
        ) : (
          <form onSubmit={(e) => void submit(e)}>
            <div className="support-kinds" role="radiogroup" aria-label="What is this about?">
              {KINDS.map((k) => (
                <button key={k.value} type="button" role="radio" aria-checked={kind === k.value} className="support-kind" onClick={() => setKind(k.value)}>
                  <strong>{k.label}</strong>
                  <span>{k.hint}</span>
                </button>
              ))}
            </div>
            <textarea
              ref={box}
              className="composer-body support-text"
              aria-label="Describe what happened"
              placeholder={kind === "bug" ? "What did you do, and what happened instead?" : "Tell us more…"}
              maxLength={MAX_LENGTH}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
            <label className="support-details">
              <input type="checkbox" checked={details} onChange={(e) => setDetails(e.target.checked)} />
              <span>Include technical details <span className="muted">(page, theme, screen size, browser). Never your mail.</span></span>
            </label>
            <footer className="composer-foot">
              <button type="submit" className="btn btn-primary" disabled={!ready}>
                <Send size={16} aria-hidden /> {phase === "sending" ? "Sending…" : "Send"}
              </button>
              {error ? (
                <span className="composer-error" role="alert">{error}</span>
              ) : (
                <span className="composer-hint">
                  {trimmed.length < MIN_LENGTH ? `${MIN_LENGTH - trimmed.length} more characters to send` : "Goes to the Mailroom team."}
                </span>
              )}
            </footer>
          </form>
        )}
      </div>
    </div>
  );
}
