import { useState } from "react";
import { Send } from "lucide-react";
import QuickReplyChips from "./QuickReplyChips";

export default function ReplyBox({ onSend }: { onSend: (text: string) => void }) {
  const [text, setText] = useState("");

  const submit = () => {
    const body = text.trim();
    if (!body) return;
    onSend(body);
    setText("");
  };

  return (
    <div className="replybox">
      <QuickReplyChips onPick={setText} />
      <div className="reply-row">
        <input
          className="field"
          value={text}
          placeholder="Write a reply"
          aria-label="Write a reply"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
        />
        <button className="btn btn-primary" onClick={submit} aria-label="Send reply">
          <Send size={16} />
        </button>
      </div>
    </div>
  );
}