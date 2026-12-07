import { useMemo, useRef, useState } from "react";
import { ChevronDown, Send, Sparkles } from "lucide-react";
import { allTemplates, compose, placeholders, split, type ReplyContext, type ReplyTemplate } from "../../lib/replies";
import { loadSettings } from "../../lib/settings";

interface Props {
  ctx: ReplyContext;
  onSend: (text: string) => void;
}

/** Inline composer pinned under the thread: type first, quick replies below. */
export default function ReplyBox({ ctx, onSend }: Props) {
  const settings = useMemo(() => loadSettings(), []);
  const { suggested, more } = split(allTemplates(settings), ctx);
  const [text, setText] = useState("");
  const [showMore, setShowMore] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);
  const blanks = placeholders(text);

  const pick = (t: ReplyTemplate) => {
    const out = compose(t.body, ctx, settings.replyFrame, settings.signature);
    setText(out);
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
  };

  const submit = () => {
    if (!text.trim() || blanks.length) return;
    onSend(text.trim());
    setText("");
  };

  const chip = (t: ReplyTemplate) => (
    <button key={t.id} type="button" className="chip" onClick={() => pick(t)}>
      {t.label}
    </button>
  );

  return (
    <section className="replybox" aria-label="Write a reply">
      <p className="reply-to">Reply to <strong>{ctx.company}</strong></p>
      <textarea
        ref={box}
        className="field reply-text"
        rows={3}
        value={text}
        placeholder={`Write a reply to ${ctx.company}…`}
        aria-label="Write a reply"
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if ((e.ctrlKey || e.metaKey) && e.key === "Enter") submit();
        }}
      />
      <div className="reply-suggestions">
        <span className="reply-quick"><Sparkles size={14} aria-hidden /> Quick replies</span>
        <div className="chips">
          {suggested.map(chip)}
          {more.length > 0 && (
            <button type="button" className="chip chip-more" aria-expanded={showMore} onClick={() => setShowMore(!showMore)}>
              More <ChevronDown size={14} />
            </button>
          )}
        </div>
        {showMore && <div className="chips reply-more">{more.map(chip)}</div>}
      </div>
      <div className="replybox-footer">
        {blanks.length > 0 ? (
          <p className="form-hint" role="status">Fill in {blanks.join(", ")} before sending.</p>
        ) : (
          <span className="reply-footer-hint">Your reply stays in this conversation.</span>
        )}
        <button type="button" className="btn btn-primary" onClick={submit} disabled={!text.trim() || blanks.length > 0}>
          <Send size={16} aria-hidden /> Send
        </button>
      </div>
    </section>
  );
}
