import { useEffect, useState } from "react";
import type { MouseEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import Avatar from "../components/ui/Avatar";
import MessageBubble from "../components/tickets/MessageBubble";
import ReplyBox, { type ReplyExtras } from "../components/tickets/ReplyBox";
import StatusStepper from "../components/tickets/StatusStepper";
import { LinkCheckpoint } from "../components/tickets/LinkCheckpoint";
import type { PendingLink } from "../components/tickets/LinkCheckpoint";
import { useAuth } from "../hooks/useAuth";
import { threadsOptions } from "../hooks/useThreads";
import { useThread } from "../hooks/useThread";
import { queryClient } from "../lib/queryClient";
import { compose } from "../lib/replies";
import type { ReplyContext } from "../lib/replies";
import { defaultTemplates } from "../lib/replyDefaults";
import { loadSettings } from "../lib/settings";
import { daysSince, toTicket } from "../lib/threads";
import { displayName } from "../lib/user";
import type { Ticket } from "../mocks/data";
import { LetterOpen } from "../components/LetterOpen";
import { EnvelopeLoader } from "../components/EnveloperLoader";

const OPENED_KEY = "mailroom:opened-letters";

function readOpened(): string[] {
  try {
    return JSON.parse(sessionStorage.getItem(OPENED_KEY) ?? "[]") as string[];
  } catch {
    return [];
  }
}

/** The ticket as the list already knows it, so the loader can show the sender's logo. */
function knownTicket(id: string): Ticket | null {
  const found = queryClient.getQueryData(threadsOptions.queryKey)?.threads.find((t) => t.id === id);
  return found ? toTicket(found) : null;
}

function Thread({ id }: { id: string }) {
  const { user } = useAuth();
  const { ticket, messages: thread, lastMessageAt, state, setStatus: saveStatus, sendReply, trustSender } = useThread(
    id,
    loadSettings().undoSendSeconds,
  );
  const [sendError, setSendError] = useState<string | null>(null);
  const [pendingLink, setPendingLink] = useState<PendingLink | null>(null);
  const [trusting, setTrusting] = useState(false);
  // A new object each time "Send a nudge" is pressed, so the reply box refills even if the text is the same.
  const [seed, setSeed] = useState<{ text: string; n: number } | null>(null);

  // Hooks must all run on every render, so these stay above the early returns below.
  const [playIntro] = useState(() => !readOpened().includes(id));

  useEffect(() => {
    try {
      const seen = readOpened();
      if (!seen.includes(id)) {
        sessionStorage.setItem(OPENED_KEY, JSON.stringify([...seen, id]));
      }
    } catch {
      /* storage unavailable: the intro just plays every time */
    }
  }, [id]);

  if (state === "loading") return <EnvelopeLoader sender={knownTicket(id)?.company} />;
  if (state === "failed") return <p>Couldn't reach the server. <Link to="/" className="link">Back to All</Link></p>;
  if (!ticket) {
    return (
      <p>
        Ticket not found. <Link to="/" className="link">Back to All</Link>
      </p>
    );
  }
  const status = ticket.status;

  const isSupport = ticket.category === "support";
  const isOther = ticket.category === "security" || ticket.category === "promo";
  const back = isSupport
    ? { to: "/support", label: "Support & Complaints" }
    : isOther
      ? { to: "/other", label: "Security & Promotions" }
      : { to: "/updates", label: "Updates & Tracking" };
  const eyebrow = isSupport
    ? "Support conversation"
    : ticket.category === "security"
      ? "Security message"
      : ticket.category === "promo"
        ? "Promotion"
        : "Company update";
  const real = thread.filter((m) => !m.forwarded);
  const last = real[real.length - 1];
  const ctx: ReplyContext = {
    company: ticket.company,
    subject: ticket.subject,
    userName: loadSettings().name.trim() || displayName(user),
    daysWaiting: last?.at === "Just now" || !lastMessageAt ? 0 : daysSince(lastMessageAt),
    status,
    awaiting: status === "resolved" ? null : last?.from === "you" ? "company" : "you",
    category: isSupport ? "support" : "updates",
  };

  // The company has gone quiet: it is their turn, and it has been at least as long as the user's setting.
  const nudgeAfter = loadSettings().nudgeAfterDays;
  const quiet =
    isSupport && status === "open" && ctx.awaiting === "company" && nudgeAfter > 0 && ctx.daysWaiting >= nudgeAfter;

  const sendNudge = () => {
    const s = loadSettings();
    const body =
      defaultTemplates.find((t) => t.id === "nudge")?.body ??
      "Just checking in on {{subject}}. Any update on this?\n\nThank you.";
    setSeed((prev) => ({ text: compose(body, ctx, s.replyFrame, s.signature), n: (prev?.n ?? 0) + 1 }));
  };

  const markSafe = () => {
    setTrusting(true);
    setSendError(null);
    trustSender()
      .catch(() => setSendError("Couldn't save that. Try again."))
      .finally(() => setTrusting(false));
  };

  const send = (text: string, extras: ReplyExtras) => {
    setSendError(null);
    sendReply(text, { ...extras, fromName: ctx.userName }).catch((e: Error) => setSendError(`Reply not sent: ${e.message}`));
  };

  // Catch clicks on any web link inside the messages and show the link check first.
  const onThreadClick = (e: MouseEvent<HTMLDivElement>) => {
    const a = (e.target as HTMLElement).closest("a");
    if (!a) return;
    const href = a.getAttribute("href") ?? "";
    if (!/^https?:\/\//i.test(href)) return; // mailto:, tel: and in-app links behave normally
    e.preventDefault();
    setPendingLink({ href, label: a.textContent ?? "" });
  };

  // Only treat the company as a domain when it looks like one (for example "jumia.co.ke").
  const senderDomain = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(ticket.company) ? ticket.company.toLowerCase() : null;

  return (
    <LetterOpen key={ticket.id} sender={ticket.company} enabled={playIntro}>
      <div className="ticket">
        <Link to={back.to} className="back">
          <ArrowLeft size={16} aria-hidden />
          <span>{back.label}</span>
        </Link>

        <div className="ticket-layout">
          <div className="ticket-main">
            <header className="ticket-head">
              <Avatar name={ticket.company} size={52} />
              <div className="ticket-title">
                <p className="eyebrow">{eyebrow}</p>
                <h1>{ticket.subject}</h1>
                <p className="muted">{ticket.company} · Last activity {ticket.at}</p>
              </div>
            </header>

            {ticket.unverified && (
              <div className="unverified-note" role="note">
                <p>
                  We couldn’t confirm who sent this. Don’t click links or share codes, payment details or
                  passwords unless you’re sure it’s really {ticket.company}.
                </p>
                <button type="button" className="btn btn-ghost unverified-action" onClick={markSafe} disabled={trusting}>
                  {trusting ? "Saving…" : "I know this sender"}
                </button>
              </div>
            )}

            <section className="ticket-status-panel" aria-label="Ticket status">
              <div className="ticket-status-copy">
                <div>
                  <h2>Status</h2>
                  <p className="muted">
                    {!isSupport
                      ? "This update is saved in your history."
                      : status === "resolved"
                        ? "This conversation is marked resolved."
                        : ctx.awaiting === "you"
                          ? "The company is waiting for your reply."
                          : `A reply from ${ticket.company} is next.`}
                  </p>
                </div>
                <span className={`ticket-status-label ${status}`}>{status === "open" ? "Open" : status === "update" ? "Update" : "Resolved"}</span>
              </div>
              {isSupport && <StatusStepper status={status} onChange={(s) => { if (s !== "update") void saveStatus(s); }} />}
            </section>

            <section className="conversation-panel" aria-label="Conversation messages">
              <div className="conversation-head">
                <div>
                  <p className="eyebrow">MESSAGE HISTORY</p>
                  <h2>Conversation</h2>
                </div>
                <span className="message-count">{thread.length} {thread.length === 1 ? "message" : "messages"}</span>
              </div>
              <div className="thread" onClick={onThreadClick}>
                {thread.map((m) => <MessageBubble key={m.id} m={m} company={ticket.company} />)}
              </div>
            </section>

            {sendError && <p className="muted" role="alert">{sendError}</p>}
            {quiet && (
              <div className="followup-note" role="note">
                <p>
                  No reply from {ticket.company} in {ctx.daysWaiting} {ctx.daysWaiting === 1 ? "day" : "days"}.
                </p>
                <button type="button" className="btn btn-ghost unverified-action" onClick={sendNudge}>
                  Send a nudge
                </button>
              </div>
            )}
            {(isSupport || ticket.category === "updates") && (
              <ReplyBox
                ctx={ctx}
                seed={seed}
                onSend={send}
                {...(ticket.canReply === false ? { blocked: ticket.replyBlockedReason ?? "no_reply" } : {})}
              />
            )}
          </div>

          <aside className="ticket-aside" aria-label="Ticket details">
            <section className="ticket-details-card">
              <p className="eyebrow">CONVERSATION DETAILS</p>
              <div className="ticket-company">
                <Avatar name={ticket.company} size={38} />
                <div>
                  <strong>{ticket.company}</strong>
                  <span className="muted">{isSupport ? "Support team" : "Company updates"}</span>
                </div>
              </div>
              <dl className="ticket-facts">
                <div>
                  <dt>Category</dt>
                  <dd>{isSupport ? "Support" : "Update"}</dd>
                </div>
                <div>
                  <dt>Last activity</dt>
                  <dd>{ticket.at}</dd>
                </div>
              </dl>
            </section>
            <section className={`ticket-next-step ${isSupport && ctx.awaiting ? "waiting" : "complete"}`}>
              <p className="eyebrow">NEXT STEP</p>
              <strong>
                {!isSupport
                  ? "No reply needed"
                  : status === "resolved"
                    ? "Conversation resolved"
                    : ctx.awaiting === "you"
                      ? "Your reply is needed"
                      : ctx.awaiting === "company"
                        ? `Waiting for ${ticket.company}`
                        : "No action needed"}
              </strong>
              <p className="muted">
                {!isSupport
                  ? "Company updates are saved here for you to refer back to."
                  : status === "resolved"
                    ? "You can still read the full conversation above."
                    : ctx.awaiting === "you"
                      ? "Reply below when you are ready."
                      : "We’ll keep this conversation together here."}
              </p>
            </section>
          </aside>
        </div>

        {pendingLink && (
          <LinkCheckpoint
            link={pendingLink}
            senderDomain={senderDomain}
            unverifiedSender={!!ticket.unverified}
            onClose={() => setPendingLink(null)}
          />
        )}
      </div>
    </LetterOpen>
  );
}

export default function TicketDetail() {
  const { id = "" } = useParams();
  return <Thread key={id} id={id} />;
}