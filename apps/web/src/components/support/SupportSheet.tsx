import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "react-router-dom";
import { Bug, Check, Lightbulb, MessageCircle, Palette, Send, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { collectContext, KINDS, MAX_LENGTH, MIN_LENGTH, sendFeedback, type FeedbackKind } from "../../lib/feedback";

interface Props {
  open: boolean;
  onClose: () => void;
}

const KIND_ICONS: Record<FeedbackKind, LucideIcon> = {
  bug: Bug,
  ux: Palette,
  idea: Lightbulb,
  other: MessageCircle,
};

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

  return createPortal(
    <div
      className="vibe-backdrop support-backdrop"
      role="presentation"
      onMouseDown={(e) => e.target === e.currentTarget && (phase === "sent" ? finish() : onClose())}
    >
      <div className="support-sheet" role="dialog" aria-modal="true" aria-labelledby="support-title">
        <header className="support-head">
          <span className="support-badge" aria-hidden>
            {phase === "sent" ? <Check size={20} /> : <MessageCircle size={20} />}
          </span>
          <div className="support-heading">
            <h2 id="support-title">{phase === "sent" ? "Thank you" : "Help and feedback"}</h2>
            {phase !== "sent" && <p>Tell us what's wrong, or what you'd like.</p>}
          </div>
          <button type="button" className="support-close" aria-label="Close" onClick={phase === "sent" ? finish : onClose}>
            <X size={18} aria-hidden />
          </button>
        </header>

        {phase === "sent" ? (
          <div className="support-done">
            <p><strong>We've got it.</strong> A person reads every report.</p>
            <p className="muted">Reference <code>{ref}</code>. If we need more detail we'll reply to your email.</p>
            <button type="button" className="btn btn-primary support-send" onClick={finish}>Done</button>
          </div>
        ) : (
          <form className="support-form" onSubmit={(e) => void submit(e)}>
            <div className="support-kinds" role="radiogroup" aria-label="What is this about?">
              {KINDS.map((k) => {
                const Icon = KIND_ICONS[k.value];
                return (
                  <button
                    key={k.value}
                    type="button"
                    role="radio"
                    aria-checked={kind === k.value}
                    className="support-kind"
                    onClick={() => setKind(k.value)}
                  >
                    <span className="support-kind-ico" aria-hidden>
                      {kind === k.value ? <Check size={16} /> : <Icon size={16} />}
                    </span>
                    <strong>{k.label}</strong>
                    <span className="support-kind-hint">{k.hint}</span>
                  </button>
                );
              })}
            </div>
            <textarea
              ref={box}
              className="support-text"
              aria-label="Describe what happened"
              placeholder={kind === "bug" ? "What did you do, and what happened instead?" : "Tell us more…"}
              maxLength={MAX_LENGTH}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
            <label className="support-details">
              <input type="checkbox" checked={details} onChange={(e) => setDetails(e.target.checked)} />
              <span>
                Include technical details <span className="muted">(page, theme, screen size, browser). Never your mail.</span>
              </span>
            </label>
            <footer className="support-foot">
              {error ? (
                <span className="support-note support-note--error" role="alert">{error}</span>
              ) : (
                <span className="support-note">
                  {trimmed.length < MIN_LENGTH ? `${MIN_LENGTH - trimmed.length} more characters to send` : "Goes to the Mailroom team."}
                </span>
              )}
              <button type="submit" className="btn btn-primary support-send" disabled={!ready}>
                <Send size={16} aria-hidden /> {phase === "sending" ? "Sending…" : "Send"}
              </button>
            </footer>
          </form>
        )}
      </div>
    </div>,
    document.body,
  );
}