import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowUp, AtSign, MailX, Slash } from "lucide-react";
import { allTemplates, compose, placeholders, split, type ReplyContext, type ReplyTemplate } from "../../lib/replies";
import { loadSettings } from "../../lib/settings";
import { SUPPORT_GROUPS, supportTemplates } from "../../lib/supportDesk";
import { useSupportDesk } from "../../hooks/useSupportDesk";
import { MAX_COPIES, parseAddresses } from "../../lib/addresses";

export interface ReplyExtras {
  cc: string[];
  bcc: string[];
}

interface Props {
  ctx: ReplyContext;
  onSend: (text: string, extras: ReplyExtras) => void;
  /** Set when the server says nobody can answer this sender. The box is replaced by an explanation. */
  blocked?: "no_reply" | "own_domain" | "invalid";
  /** Where the reply will actually go (shown as a small pill). Optional. */
  to?: string | null;
  /** Text to drop into the box, e.g. from a "Send a nudge" banner. Change `n` to apply the same text again. */
  seed?: { text: string; n: number } | null;
}

const BLOCKED: Record<NonNullable<Props["blocked"]>, { title: string; hint: string }> = {
  no_reply: {
    title: "This sender doesn't accept replies",
    hint: "It sends from a no-reply address, so a reply would never be read. Look for a help or contact link in the message itself.",
  },
  own_domain: {
    title: "This conversation can't be replied to",
    hint: "The address belongs to Mailroom, so a reply would only come back to you.",
  },
  invalid: {
    title: "There is no address to reply to",
    hint: "The original message didn't include a usable sender address.",
  },
};

const isMac = typeof navigator !== "undefined" && /mac|iphone|ipad/i.test(navigator.platform || navigator.userAgent);

/** Inline composer pinned under the thread: a calm writing surface first, quick replies tucked underneath. */
export default function ReplyBox({ ctx, onSend, blocked, to, seed }: Props) {
  const settings = useMemo(() => loadSettings(), []);
  const { suggested, more } = split(allTemplates(settings), ctx);
  // Support-team handles get their own view: replies to the people who wrote in, grouped by kind.
  const { isSupport } = useSupportDesk();
  const [text, setText] = useState("");
  const [menu, setMenu] = useState(false);
  const [active, setActive] = useState(0);
  const [showCopies, setShowCopies] = useState(false);
  const [cc, setCc] = useState("");
  const [bcc, setBcc] = useState("");
  const box = useRef<HTMLTextAreaElement>(null);
  const blanks = placeholders(text);

  const ccList = parseAddresses(cc);
  const bccList = parseAddresses(bcc);
  const badCopy = ccList.bad[0] ?? bccList.bad[0];
  const copyProblem = badCopy
    ? `"${badCopy}" isn't a valid email address.`
    : ccList.ok.length + bccList.ok.length > MAX_COPIES
      ? `Add at most ${MAX_COPIES} Cc and Bcc addresses in total.`
      : null;

  // The box grows with what is typed (up to a ceiling), so short replies stay compact.
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [text, blocked]);

  const focusAtFirstBlank = useCallback((out: string) => {
    requestAnimationFrame(() => {
      const el = box.current;
      if (!el) return;
      el.focus();
      const first = placeholders(out)[0];
      if (first) {
        const i = out.indexOf(first);
        el.setSelectionRange(i, i + first.length);
      }
    });
  }, []);

  // A new seed (say, from a "Send a nudge" button) replaces the draft. Applied while rendering, not in an effect.
  const [appliedSeed, setAppliedSeed] = useState(seed ?? null);
  if (seed && seed !== appliedSeed) {
    setAppliedSeed(seed);
    setText(seed.text);
  }
  useEffect(() => {
    if (seed) focusAtFirstBlank(seed.text);
  }, [seed, focusAtFirstBlank]);

  if (blocked) {
    const b = BLOCKED[blocked];
    return (
      <section className="replybox rb rb-blocked" aria-label="Replies unavailable">
        <span className="rb-blocked-icon" aria-hidden>
          <MailX size={18} />
        </span>
        <div>
          <p className="rb-blocked-title">{b.title}</p>
          <p className="rb-blocked-hint">{b.hint}</p>
        </div>
      </section>
    );
  }

  const pick = (t: ReplyTemplate) => {
    const out = compose(t.body, ctx, isSupport ? false : settings.replyFrame, settings.signature);
    setText(out);
    focusAtFirstBlank(out);
  };

  const canSend = !!text.trim() && !text.startsWith("/") && blanks.length === 0 && !copyProblem;

  const submit = () => {
    if (!canSend) return;
    onSend(text.trim(), { cc: ccList.ok, bcc: bccList.ok });
    setText("");
  };

  // Typing "/" lists the templates, filtered by whatever follows it
  const slash = text.startsWith("/") && !text.includes("\n");
  const query = slash ? text.slice(1).toLowerCase() : "";
  const commands = (
    isSupport
      ? SUPPORT_GROUPS.flatMap((g) => supportTemplates.filter((t) => t.group === g.id).map((t) => ({ t: t as ReplyTemplate, group: g.label })))
          // Resolved tickets list the "Resolved" replies first
          .sort((x, y) => (ctx.status === "resolved" ? Number(y.group === "Resolved") - Number(x.group === "Resolved") : 0))
      : [...suggested.map((t) => ({ t, group: "Suggested" })), ...more.map((t) => ({ t, group: "More" }))]
  ).filter((c) => `${c.group} ${c.t.label}`.toLowerCase().includes(query));
  const open = (menu || slash) && commands.length > 0;
  const current = Math.min(active, commands.length - 1);

  const choose = (t: ReplyTemplate) => {
    setMenu(false);
    setActive(0);
    pick(t);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") return submit();
    if (!open) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const next = (current + (e.key === "ArrowDown" ? 1 : -1) + commands.length) % commands.length;
      setActive(next);
      document.getElementById(`mc-cmd-${next}`)?.scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter" || e.key === "Tab") {
      e.preventDefault();
      choose(commands[current].t);
    } else if (e.key === "Escape") {
      e.preventDefault();
      setMenu(false);
      if (slash) setText("");
    }
  };

  return (
    <section className="replybox rb" aria-label="Write a reply">
      <header className="rb-head">
        <p className="rb-title" title={to ?? undefined}>
          Reply to <strong>{ctx.company}</strong>
          {isSupport && <span className="rb-desk-tag">Support desk</span>}
        </p>
        <button
          type="button"
          className={`rb-pill ${showCopies ? "on" : ""}`}
          aria-expanded={showCopies}
          onClick={() => setShowCopies(!showCopies)}
        >
          <AtSign size={13} aria-hidden /> Cc / Bcc
        </button>
      </header>

      {showCopies && (
        <div className="rb-copies">
          <label className="rb-copy-row">
            <span>Cc</span>
            <input type="text" inputMode="email" autoComplete="off" value={cc} onChange={(e) => setCc(e.target.value)} placeholder="name@example.com" />
          </label>
          <label className="rb-copy-row">
            <span>Bcc</span>
            <input type="text" inputMode="email" autoComplete="off" value={bcc} onChange={(e) => setBcc(e.target.value)} />
          </label>
          {copyProblem && (
            <p className="form-hint rb-copy-note" role="status">
              {copyProblem}
            </p>
          )}
        </div>
      )}

      <div className="rb-composer">
        {open && (
          <ul className="rb-menu" role="listbox" id="rb-menu" aria-label="Reply templates">
            {commands.map((c, i) => (
              <li key={c.t.id} role="presentation">
                {c.group !== commands[i - 1]?.group && <p className="rb-group">{c.group}</p>}
                <button
                  type="button"
                  role="option"
                  id={`mc-cmd-${i}`}
                  tabIndex={-1}
                  aria-selected={i === current}
                  onMouseEnter={() => setActive(i)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => choose(c.t)}
                >
                  <b>{c.t.label}</b>
                  <span>{c.t.body}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <button
          type="button"
          className={`rb-icon ${open ? "on" : ""}`}
          aria-label="Reply templates"
          aria-expanded={open}
          title="Reply templates"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => { setMenu(!open); box.current?.focus(); }}
        >
          <Slash size={18} aria-hidden />
        </button>
        <textarea
          ref={box}
          className="rb-input"
          rows={1}
          value={text}
          placeholder={`Reply to ${ctx.company}`}
          aria-label="Write a reply"
          aria-controls="rb-menu"
          aria-activedescendant={open ? `mc-cmd-${current}` : undefined}
          onChange={(e) => { setText(e.target.value); setActive(0); setMenu(false); }}
          onKeyDown={onKeyDown}
          onBlur={() => setMenu(false)}
        />
        <button type="button" className="rb-send" onClick={submit} disabled={!canSend} aria-label="Send" title={`Send (${isMac ? "⌘" : "Ctrl"} + Enter)`}>
          <ArrowUp size={18} strokeWidth={2.4} aria-hidden />
        </button>
      </div>

      {blanks.length > 0 && (
        <p className="form-hint rb-note" role="status">
          Fill in {blanks.join(", ")} before sending.
        </p>
      )}
    </section>
  );
}
