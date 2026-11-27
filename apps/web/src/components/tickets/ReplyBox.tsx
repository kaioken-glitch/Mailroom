import { useMemo, useRef, useState } from "react";
import { ChevronDown, Send } from "lucide-react";
import { allTemplates, compose, placeholders, split, type ReplyContext, type ReplyTemplate } from "../../lib/replies";
import { loadSettings } from "../../lib/settings";

interface Props {
  ctx: ReplyContext;
  onSend: (text: string) => void;
}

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
    <button key={t.id} className="chip" onClick={() => pick(t)}>
      {t.label}
    </button>
  );

  return (
    <div className="replybox">
      <div className="chips">
        {suggested.map(chip)}
        {more.length > 0 && (
          <button className="chip chip-more" aria-expanded={showMore} onClick={() => setShowMore(!showMore)}>
            More <ChevronDown size={12} />
          </button>
        )}
      </div>
      {showMore && <div className="chips">{more.map(chip)}</div>}
      <textarea
        ref={box}
        className="field reply-text"
        rows={4}
        value={text}
        placeholder="Write a reply, or pick a suggestion above"
        aria-label="Write a reply"
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if ((e.ctrlKey || e.metaKey) && e.key === "Enter") submit();
        }}
      />
      {blanks.length > 0 && (
        <p className="form-hint" role="status">
          Fill in {blanks.join(", ")} before sending.
        </p>
      )}
      <div className="reply-actions">
        <button className="btn btn-primary" onClick={submit} disabled={!text.trim() || blanks.length > 0}>
          <Send size={16} /> Send
        </button>
      </div>
    </div>
  );
}