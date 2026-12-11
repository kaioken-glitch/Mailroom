import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AtSign, ChevronDown, CornerDownRight, MailX, Send, Sparkles } from "lucide-react";
import Avatar from "../ui/Avatar";
import { allTemplates, compose, placeholders, split, type ReplyContext, type ReplyTemplate } from "../../lib/replies";
import { loadSettings } from "../../lib/settings";
import { SUPPORT_GROUPS, supportTemplates, type SupportGroup } from "../../lib/supportDesk";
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
  const [chosenGroup, setChosenGroup] = useState<SupportGroup | null>(null);
  const group: SupportGroup = chosenGroup ?? (ctx.status === "resolved" ? "resolved" : "bug");
  const [text, setText] = useState("");
  const [showMore, setShowMore] = useState(false);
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
    el.style.height = `${Math.min(el.scrollHeight, 320)}px`;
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

  const canSend = !!text.trim() && blanks.length === 0 && !copyProblem;

  const submit = () => {
    if (!canSend) return;
    onSend(text.trim(), { cc: ccList.ok, bcc: bccList.ok });
    setText("");
  };

  const chip = (t: ReplyTemplate) => (
    <button key={t.id} type="button" className="chip rb-chip" onClick={() => pick(t)}>
      {t.label}
    </button>
  );

  return (
    <section className="replybox rb" aria-label="Write a reply">
      <header className="rb-head">
        <Avatar name={ctx.company} size={30} />
        <div className="rb-head-text">
          <p className="rb-title">
            Reply to <strong>{ctx.company}</strong>
            {isSupport && <span className="rb-desk-tag">Support desk</span>}
          </p>
          {to && (
            <p className="rb-to" title={to}>
              <CornerDownRight size={12} aria-hidden /> <span>{to}</span>
            </p>
          )}
        </div>
        <button
          type="button"
          className={`rb-pill ${showCopies ? "on" : ""}`}
          aria-expanded={showCopies}
          onClick={() => setShowCopies(!showCopies)}
        >
          <AtSign size={13} aria-hidden /> Cc / Bcc
        </button>
      </header>

      <div className="reply-compose rb-surface">
        {showCopies && (
          <div className="rb-copies">
            <label className="composer-row">
              <span>Cc</span>
              <input type="text" inputMode="email" autoComplete="off" value={cc} onChange={(e) => setCc(e.target.value)} placeholder="name@example.com" />
            </label>
            <label className="composer-row">
              <span>Bcc</span>
              <input type="text" inputMode="email" autoComplete="off" value={bcc} onChange={(e) => setBcc(e.target.value)} />
            </label>
            {copyProblem && (
              <p className="form-hint composer-row-note" role="status">
                {copyProblem}
              </p>
            )}
          </div>
        )}
        <textarea
          ref={box}
          className="field reply-text rb-text"
          rows={3}
          value={text}
          placeholder={`Write a reply to ${ctx.company}…`}
          aria-label="Write a reply"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === "Enter") submit();
          }}
        />
      </div>

      {isSupport ? (
        <div className="reply-suggestions rb-quick rb-desk">
          <div className="rb-groups" role="tablist" aria-label="Kind of reply">
            {SUPPORT_GROUPS.map((g) => (
              <button
                key={g.id}
                type="button"
                role="tab"
                aria-selected={group === g.id}
                className="rb-group"
                onClick={() => setChosenGroup(g.id)}
              >
                {g.label}
              </button>
            ))}
          </div>
          <div className="chips rb-rail rb-desk-chips" role="tabpanel">
            {supportTemplates.filter((t) => t.group === group).map(chip)}
          </div>
        </div>
      ) : (
      <div className="reply-suggestions rb-quick">
        <span className="reply-quick">
          <Sparkles size={13} aria-hidden /> Quick replies
        </span>
        <div className="chips rb-rail">
          {suggested.map(chip)}
          {more.length > 0 && (
            <button type="button" className="chip chip-more rb-chip rb-chip-more" aria-expanded={showMore} onClick={() => setShowMore(!showMore)}>
              More <ChevronDown size={13} aria-hidden />
            </button>
          )}
        </div>
        {showMore && <div className="chips reply-more rb-more">{more.map(chip)}</div>}
      </div>
      )}

      <footer className="replybox-footer rb-foot">
        {blanks.length > 0 ? (
          <p className="form-hint rb-note" role="status">
            Fill in {blanks.join(", ")} before sending.
          </p>
        ) : (
          <span className="reply-footer-hint rb-hint">
            <kbd>{isMac ? "⌘" : "Ctrl"}</kbd>
            <kbd>↵</kbd> to send
          </span>
        )}
        <button type="button" className="btn btn-primary rb-send" onClick={submit} disabled={!canSend}>
          <span>Send</span>
          <Send size={15} aria-hidden />
        </button>
      </footer>
    </section>
  );
}