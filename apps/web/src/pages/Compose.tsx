import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, AtSign, Check, PenLine, Send, X } from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { useProfile } from "../hooks/useProfile";
import { countsOptions, threadsOptions } from "../hooks/useThreads";
import { MAX_COPIES, parseAddresses } from "../lib/addresses";
import { apiFetch } from "../lib/api";
import { queryClient } from "../lib/queryClient";
import { loadSettings } from "../lib/settings";
import { appAddress, displayName } from "../lib/user";

type Phase =
  | { name: "editing" }
  | { name: "sending" }
  | { name: "queued"; threadId: string; key: string; to: string }
  | { name: "undone" };

interface ComposeResponse {
  status: string;
  threadId: string;
  duplicate?: boolean;
}

/** Start a new conversation from your Mailroom address. Replies come back into the thread it creates. */
export default function Compose() {
  const { user } = useAuth();
  const { username } = useProfile();
  const settings = useMemo(() => loadSettings(), []);
  const from = appAddress(username);
  const fromName = settings.name.trim() || displayName(user);

  const [to, setTo] = useState("");
  const [cc, setCc] = useState("");
  const [bcc, setBcc] = useState("");
  const [showCopies, setShowCopies] = useState(false);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [phase, setPhase] = useState<Phase>({ name: "editing" });
  const [error, setError] = useState<string | null>(null);
  // One key per attempt: a retry after a network error reuses it, so the email can never go out twice.
  const attempt = useRef(crypto.randomUUID());
  // True while the undo window is open. Flips to false by itself once the email has gone out.
  const [undoOpen, setUndoOpen] = useState(false);
  const queuedKey = phase.name === "queued" ? phase.key : null;

  useEffect(() => {
    if (!queuedKey || settings.undoSendSeconds === 0) return;
    const timer = window.setTimeout(() => setUndoOpen(false), settings.undoSendSeconds * 1000);
    return () => window.clearTimeout(timer);
  }, [queuedKey, settings.undoSendSeconds]);

  const toList = parseAddresses(to);
  const ccList = parseAddresses(cc);
  const bccList = parseAddresses(bcc);
  const badAddress = toList.bad[0] ?? ccList.bad[0] ?? bccList.bad[0];
  const problem = badAddress
    ? `"${badAddress}" isn't a valid email address.`
    : toList.ok.length > 1
      ? "Put one address in To. Use Cc to include more people."
      : ccList.ok.length + bccList.ok.length > MAX_COPIES
        ? `Add at most ${MAX_COPIES} Cc and Bcc addresses in total.`
        : null;
  const ready = toList.ok.length === 1 && subject.trim().length > 0 && body.trim().length > 0 && !problem && !!from;

  const refreshAfter = (seconds: number) =>
    window.setTimeout(() => {
      void queryClient.invalidateQueries({ queryKey: threadsOptions.queryKey });
      void queryClient.invalidateQueries({ queryKey: countsOptions.queryKey });
    }, seconds * 1000 + 3000);

  const submit = async (e: { preventDefault(): void }) => {
    e.preventDefault();
    if (!ready || phase.name === "sending") return;
    setError(null);
    setPhase({ name: "sending" });
    const undoSeconds = settings.undoSendSeconds;
    try {
      const res = await apiFetch<ComposeResponse>("/api/emails/compose", {
        method: "POST",
        body: JSON.stringify({
          to: toList.ok[0],
          subject: subject.trim(),
          body: body.trim(),
          undoSeconds,
          idempotencyKey: attempt.current,
          fromName,
          ...(ccList.ok.length ? { cc: ccList.ok } : {}),
          ...(bccList.ok.length ? { bcc: bccList.ok } : {}),
        }),
      });
      setUndoOpen(undoSeconds > 0);
      setPhase({ name: "queued", threadId: res.threadId, key: attempt.current, to: toList.ok[0] ?? "" });
      refreshAfter(undoSeconds);
    } catch (err) {
      setPhase({ name: "editing" });
      setError(err instanceof Error ? err.message : "Couldn't send that. Try again.");
    }
  };

  const undo = async () => {
    if (phase.name !== "queued") return;
    try {
      await apiFetch("/api/emails/reply/undo", { method: "POST", body: JSON.stringify({ idempotencyKey: phase.key }) });
      attempt.current = crypto.randomUUID();
      setPhase({ name: "undone" });
      void queryClient.invalidateQueries({ queryKey: threadsOptions.queryKey });
    } catch {
      setError("It's too late to undo: the email has already been sent.");
    }
  };

  const another = () => {
    attempt.current = crypto.randomUUID();
    setTo("");
    setCc("");
    setBcc("");
    setSubject("");
    setBody("");
    setError(null);
    setPhase({ name: "editing" });
  };

  const done = (icon: ReactNode, title: string, text: string, actions: ReactNode) => (
    <div className="page compose-page">
      <section className="replybox composer composer-done" aria-live="polite">
        <span className="composer-done-icon" aria-hidden>{icon}</span>
        <h1>{title}</h1>
        <p className="muted">{text}</p>
        {error && <p className="composer-error" role="alert">{error}</p>}
        <div className="composer-actions">{actions}</div>
      </section>
    </div>
  );

  if (phase.name === "queued") {
    return undoOpen
      ? done(
          <Send size={22} />,
          "Sending…",
          `Your email to ${phase.to} goes out in a few seconds.`,
          <>
            <button type="button" className="btn btn-ghost" onClick={() => void undo()}>Undo</button>
            <Link className="btn btn-primary" to={`/ticket/${phase.threadId}`}>Open conversation</Link>
          </>,
        )
      : done(
          <Check size={22} />,
          "Sent",
          `Your email to ${phase.to} is on its way. Replies will appear in this conversation.`,
          <>
            <Link className="btn btn-primary" to={`/ticket/${phase.threadId}`}>Open conversation</Link>
            <button type="button" className="btn btn-ghost" onClick={another}>Write another</button>
          </>,
        );
  }

  if (phase.name === "undone") {
    return done(
      <X size={22} />,
      "Cancelled",
      "Nothing was sent.",
      <button type="button" className="btn btn-primary" onClick={another}>Write a new email</button>,
    );
  }

  const shownError = problem ?? error;

  return (
    <div className="page compose-page">
      <Link to="/" className="back">
        <ArrowLeft size={16} aria-hidden />
        <span>Home</span>
      </Link>

      <form
        className="replybox composer"
        aria-label="New email"
        onSubmit={(e) => void submit(e)}
        onKeyDown={(e) => {
          if ((e.ctrlKey || e.metaKey) && e.key === "Enter") void submit(e);
        }}
      >
        <header className="composer-head">
          <span className="composer-badge" aria-hidden>
            <PenLine size={18} />
          </span>
          <div className="composer-heading">
            <h1 className="composer-title">New email</h1>
            <p className="composer-sub">Replies come back to you here, in one conversation.</p>
          </div>
          {from && (
            <span className="composer-from" title="Replies come back into this conversation">
              From <code>{from}</code>
            </span>
          )}
        </header>

        <label className="composer-row">
          <span>To</span>
          <input type="text" inputMode="email" autoComplete="off" autoFocus value={to} onChange={(e) => setTo(e.target.value)} placeholder="name@example.com" />
          {!showCopies && (
            <button type="button" className="composer-toggle" onClick={() => setShowCopies(true)}>
              <AtSign size={13} aria-hidden /> Cc / Bcc
            </button>
          )}
        </label>
        {showCopies && (
          <>
            <label className="composer-row">
              <span>Cc</span>
              <input type="text" inputMode="email" autoComplete="off" value={cc} onChange={(e) => setCc(e.target.value)} />
            </label>
            <label className="composer-row">
              <span>Bcc</span>
              <input type="text" inputMode="email" autoComplete="off" value={bcc} onChange={(e) => setBcc(e.target.value)} />
            </label>
          </>
        )}
        <label className="composer-row composer-row--subject">
          <span>Subject</span>
          <input type="text" maxLength={200} value={subject} onChange={(e) => setSubject(e.target.value)} />
        </label>

        <textarea
          className="composer-body"
          aria-label="Message"
          placeholder="Write your message…"
          maxLength={10000}
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />

        <footer className="composer-foot">
          {shownError ? (
            <span className="composer-error" role="alert">{shownError}</span>
          ) : (
            <span className="composer-hint">
              {from ? "Replies come back into this conversation." : "Set up your Mailroom address first."}
              {settings.undoSendSeconds > 0 && ` You can undo for ${settings.undoSendSeconds}s.`}
            </span>
          )}
          {body.length > 0 && <span className="composer-count">{body.length.toLocaleString()} / 10,000</span>}
          <button type="submit" className="btn btn-primary composer-send" disabled={!ready || phase.name === "sending"}>
            <span>{phase.name === "sending" ? "Sending…" : "Send"}</span>
            <Send size={15} aria-hidden />
          </button>
        </footer>
      </form>
    </div>
  );
}