import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import Logo from "../assets/logo.svg";
import "../styles/landing.css";

const logoMask = { WebkitMaskImage: `url(${Logo})`, maskImage: `url(${Logo})` };

const MOCK = [
  { co: "Skyway Air", note: "Your refund request is with our team", at: "2h", chip: "Reply needed", tone: "need", ref: "4F2A91", color: "#8a3a2b", hot: true },
  { co: "Parcel & Co", note: "Out for delivery today", at: "5h", chip: "Update", tone: "upd", ref: "91C0DE", color: "#2a5b8a", hot: false },
  { co: "Brightwave Energy", note: "Billing question: resolved", at: "1d", chip: "Resolved", tone: "done", ref: "7B13A2", color: "#2f6b3a", hot: false },
];

const STEPS = [
  ["Get your address", <>Sign up and Mailroom gives you your own address, like <code>you@in.mailroom.com.de</code>.</>],
  ["Give it to companies", "Use it for airlines, shops, banks and utilities instead of your personal email."],
  ["Replies sort themselves", "Messages are grouped by company, and anything waiting on you is marked so nothing slips by."],
] as const;

const FEATURES = [
  ["Tickets", "One thread per company", "Support conversations are grouped by company with a clear status: open, active or resolved."],
  ["Needs reply", "Know what's waiting on you", "See at a glance which conversations need your answer and which are waiting on the company."],
  ["Updates", "Tracking without the noise", "Order and delivery updates stay in their own place, so they never push a real reply off screen."],
  ["Security", "Safety net for sign-ins", "Sign-in and security mail is forwarded to your personal email, so you are never locked out of an account."],
  ["Newsletters", "Promotions handled", "Newsletters and promotions are kept out of your way instead of piling up next to your tickets."],
  ["Replies", "Answer from one place", "Reply to companies right from Mailroom, with reply templates for the messages you send often."],
] as const;

/** Public front page. Logged-out visitors land here; signed-in users go straight to the app. */
export default function Landing() {
  const { user, loading } = useAuth();
  const [hasVideo, setHasVideo] = useState(false);

  // Shows the video section only once public/promo.mp4 exists (a missing file would come back as the app's HTML).
  useEffect(() => {
    fetch("/promo.mp4", { method: "HEAD" })
      .then((r) => setHasVideo(r.ok && /video/.test(r.headers.get("content-type") ?? "")))
      .catch(() => {});
  }, []);

  if (!loading && user) return <Navigate to="/" replace />;

  return (
    <div className="lp">
      <div className="lp-stripe" aria-hidden="true" />

      <header className="lp-wrap lp-top">
        <Link to="/welcome" aria-label="Mailroom home">
          <span className="lp-logo" role="img" aria-label="Mailroom" style={logoMask} />
        </Link>
        <nav aria-label="Account">
          <Link className="lp-btn lp-btn-sm lp-login" to="/login">Log in</Link>
          <Link className="lp-btn lp-btn-sm lp-btn-primary" to="/signup">Get your address</Link>
        </nav>
      </header>

      <main>
        <div className="lp-wrap lp-hero">
          <div>
            <p className="lp-eyebrow">Support and updates, in one place</p>
            <h1>Give your inbox <em>some room.</em></h1>
            <p className="lp-lede">
              Mailroom gives you a dedicated address for every company that writes to you. Support tickets, order updates and replies land in one tidy place, and your personal email stays for what matters.
            </p>
            <div className="lp-cta">
              <Link className="lp-btn lp-btn-primary" to="/signup">Get your address</Link>
              <a className="lp-btn" href="#how">See how it works</a>
            </div>
          </div>

          <div className="lp-mock" aria-hidden="true">
            <div className="lp-mock-addr"><span>Your Mailroom address</span><code>you@in.mailroom.com.de</code></div>
            {MOCK.map((m) => (
              <div key={m.ref} className={`lp-mrow${m.hot ? " lp-hot" : ""}`}>
                <i className="lp-stamp" style={{ background: m.color }}>{m.co[0]}</i>
                <div><b>{m.co}</b><small>{m.note}</small></div>
                <time>{m.at}</time>
                <span className={`lp-chip lp-${m.tone}`}>{m.chip}</span>
                <span className="lp-ref">REF {m.ref}</span>
              </div>
            ))}
          </div>
        </div>

        <section id="how" className="lp-band">
          <div className="lp-wrap">
            <div className="lp-head">
              <p className="lp-eyebrow">How it works</p>
              <h2>Three steps, then it runs itself.</h2>
            </div>
            <div className="lp-grid lp-three">
              {STEPS.map(([title, text], i) => (
                <article key={title} className="lp-card">
                  <span className="lp-num">{i + 1}</span>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="features">
          <div className="lp-wrap">
            <div className="lp-head">
              <p className="lp-eyebrow">What you get</p>
              <h2>Built for the mail you actually have to answer.</h2>
              <p>Most inboxes bury support threads under promotions. Mailroom keeps the conversations that need you in front.</p>
            </div>
            <div className="lp-grid lp-three">
              {FEATURES.map(([tag, title, text]) => (
                <article key={title} className="lp-card">
                  <span className="lp-tag">{tag}</span>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {hasVideo && (
          <section className="lp-band">
            <div className="lp-wrap">
              <div className="lp-head">
                <p className="lp-eyebrow">See it in action</p>
                <h2>Thirty seconds with Mailroom.</h2>
              </div>
              <div className="lp-video-frame">
                <video controls preload="none" playsInline src="/promo.mp4" />
              </div>
            </div>
          </section>
        )}

        <section>
          <div className="lp-wrap">
            <div className="lp-final">
              <h2>Ready to give your inbox some room?</h2>
              <p>Create your Mailroom address and use it the next time a company asks for your email.</p>
              <Link className="lp-btn lp-btn-primary" to="/signup">Get your address</Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="lp-site-foot">
        <div className="lp-stripe" aria-hidden="true" />
        <div className="lp-wrap">
          <div className="lp-foot-grid">
            <div className="lp-foot-brand">
              <span className="lp-logo" role="img" aria-label="Mailroom" style={logoMask} />
              <p>One inbox for support and company updates, kept apart from your personal email.</p>
              <div className="lp-socials">
                <a className="lp-social" href="https://www.instagram.com/mailroom2026" target="_blank" rel="noopener noreferrer" aria-label="Mailroom on Instagram, @mailroom2026">
                  <i className="lp-glyph" aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                      <rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.2" cy="6.8" r="0.6" fill="currentColor" />
                    </svg>
                  </i>
                  <span><small>Instagram</small>@mailroom2026</span>
                </a>
                <a className="lp-social" href="https://www.threads.com/@mailroom2026" target="_blank" rel="noopener noreferrer" aria-label="Mailroom on Threads, @mailroom2026">
                  <i className="lp-glyph" aria-hidden="true">@</i>
                  <span><small>Threads</small>@mailroom2026</span>
                </a>
              </div>
            </div>
            <nav className="lp-foot-col" aria-label="Product">
              <h2>Product</h2>
              <a href="#how">How it works</a>
              <a href="#features">What you get</a>
              <Link to="/signup">Get your address</Link>
            </nav>
            <nav className="lp-foot-col" aria-label="Account">
              <h2>Account</h2>
              <Link to="/login">Log in</Link>
              <Link to="/signup">Sign up</Link>
              <Link to="/status">System status</Link>
            </nav>
          </div>
          <div className="lp-foot-bottom">
            <span>&copy; 2026 Mailroom</span>
            <span>Give your inbox some room.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}