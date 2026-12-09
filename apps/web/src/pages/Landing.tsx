import { useEffect, useRef, useState } from "react";
import type { CSSProperties, MouseEvent as ReactMouseEvent, ReactNode, RefObject } from "react";
import { Link, Navigate } from "react-router-dom";
import { ArrowRight, Bell, Check, LifeBuoy, Newspaper, Reply, Send, ShieldCheck, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import DesktopDownload from "../components/DesktopDownload";
import Logo from "../assets/logo.svg";
import "../styles/Landing.css";

const logoMask = { WebkitMaskImage: `url(${Logo})`, maskImage: `url(${Logo})` };

type Tone = "need" | "upd" | "done" | "sec";
type Tab = "all" | "need" | "upd";

const MOCK: { co: string; note: string; at: string; chip: string; tone: Tone; ref: string; color: string }[] = [
  { co: "Skyway Air", note: "Your refund request is with our team", at: "2h", chip: "Reply needed", tone: "need", ref: "4F2A91", color: "#8a3a2b" },
  { co: "Parcel & Co", note: "Out for delivery today", at: "5h", chip: "Update", tone: "upd", ref: "91C0DE", color: "#2a5b8a" },
  { co: "Loomcart", note: "Your order has shipped", at: "8h", chip: "Update", tone: "upd", ref: "C41D07", color: "#6b4a9a" },
  { co: "Northbank", note: "New sign-in alert, forwarded to your personal email", at: "1d", chip: "Forwarded", tone: "sec", ref: "A83E5C", color: "#0f766e" },
  { co: "Brightwave Energy", note: "Billing question: resolved", at: "2d", chip: "Resolved", tone: "done", ref: "7B13A2", color: "#2f6b3a" },
];

const TABS: { id: Tab; label: string }[] = [
  { id: "all", label: "All" },
  { id: "need", label: "Needs reply" },
  { id: "upd", label: "Updates" },
];

const STEPS = [
  ["Get your address", <>Sign up and Mailroom gives you your own address, like <code>you@in.mailroom.com.de</code>.</>],
  ["Give it to companies", "Use it for airlines, shops, banks and utilities instead of your personal email."],
  ["Replies sort themselves", "Messages are grouped by company, and anything waiting on you is marked so nothing slips by."],
] as const;

const FEATURES: { icon: LucideIcon; tag: string; title: string; text: string }[] = [
  { icon: LifeBuoy, tag: "Tickets", title: "One thread per company", text: "Support conversations are grouped by company with a clear status: open, active or resolved." },
  { icon: Reply, tag: "Needs reply", title: "Know what's waiting on you", text: "See at a glance which conversations need your answer and which are waiting on the company." },
  { icon: Bell, tag: "Updates", title: "Tracking without the noise", text: "Order and delivery updates stay in their own place, so they never push a real reply off screen." },
  { icon: ShieldCheck, tag: "Security", title: "Safety net for sign-ins", text: "Sign-in and security mail is forwarded to your personal email, so you are never locked out of an account." },
  { icon: Newspaper, tag: "Newsletters", title: "Promotions handled", text: "Newsletters and promotions are kept out of your way instead of piling up next to your tickets." },
  { icon: Send, tag: "Replies", title: "Answer from one place", text: "Reply to companies right from Mailroom, with reply templates for the messages you send often." },
];

const FAQ: [string, ReactNode][] = [
  ["What is a Mailroom address?", <>A personal address on Mailroom, like <code>you@in.mailroom.com.de</code>. You give it to airlines, shops, banks and utilities instead of your personal email, and everything they send lands in your Mailroom.</>],
  ["Do I stop using my personal email?", "No. Your personal email stays for people and the things that matter. Mailroom only handles mail from companies you gave your Mailroom address to."],
  ["What happens to sign-in and security emails?", "They are forwarded to your personal email as well, so a login code or security alert never gets stuck somewhere you aren't looking."],
  ["Can I reply to companies?", "Yes. Reply from Mailroom and your message goes to the company, with reply templates for the messages you send often."],
  ["Is there a desktop app?", "Yes, for Windows, macOS and Linux. Open this page on a computer and use the download button."],
  ["How do I know Mailroom is working?", <>The public <Link to="/status">status page</Link> shows how the system is doing right now.</>],
];

function scrollToId(id: string) {
  return (e: ReactMouseEvent) => {
    e.preventDefault();
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById(id)?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  };
}

/** Fades sections in as they scroll into view. Does nothing for reduced-motion users. */
function useReveal(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const root = ref.current;
    if (!root || typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const items = Array.from(root.querySelectorAll<HTMLElement>(".lp-reveal"));
    // Anything already on screen shows straight away, so the first view never flickers
    items.forEach((el) => {
      if (el.getBoundingClientRect().top < window.innerHeight) el.classList.add("lp-in");
    });
    root.classList.add("lp-anim");

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting) {
            en.target.classList.add("lp-in");
            io.unobserve(en.target);
          }
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
    );
    items.forEach((el) => {
      if (!el.classList.contains("lp-in")) io.observe(el);
    });
    return () => io.disconnect();
  }, [ref]);
}

const delay = (i: number) => ({ "--d": `${i * 70}ms` }) as CSSProperties;

/** Public front page. Logged-out visitors land here; signed-in users go straight to the app. */
export default function Landing() {
  const { user, loading } = useAuth();
  const [hasVideo, setHasVideo] = useState(false);
  const [tab, setTab] = useState<Tab>("all");
  const rootRef = useRef<HTMLDivElement>(null);

  // Shows the video section only once public/promo.mp4 exists (a missing file would come back as the app's HTML).
  useEffect(() => {
    fetch("/promo.mp4", { method: "HEAD" })
      .then((r) => setHasVideo(r.ok && /video/.test(r.headers.get("content-type") ?? "")))
      .catch(() => {});
  }, []);

  useReveal(rootRef);

  if (!loading && user) return <Navigate to="/" replace />;

  // The download section is for desktop browsers only (not phones, not inside the desktop app itself)
  const showDesktop =
    import.meta.env.VITE_TARGET !== "desktop" && !/Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

  const rows = MOCK.filter((m) => tab === "all" || m.tone === tab);
  const counts: Record<Tab, number> = {
    all: MOCK.length,
    need: MOCK.filter((m) => m.tone === "need").length,
    upd: MOCK.filter((m) => m.tone === "upd").length,
  };

  return (
    <div className="lp" ref={rootRef}>
      <div className="lp-stripe" aria-hidden="true" />

      <header className="lp-bar">
        <div className="lp-wrap lp-top">
          <Link to="/welcome" aria-label="Mailroom home">
            <span className="lp-logo" role="img" aria-label="Mailroom" style={logoMask} />
          </Link>
          <nav className="lp-links" aria-label="Sections">
            <a href="#how" onClick={scrollToId("how")}>How it works</a>
            <a href="#features" onClick={scrollToId("features")}>Features</a>
            <a href="#faq" onClick={scrollToId("faq")}>FAQ</a>
          </nav>
          <nav className="lp-acct" aria-label="Account">
            <Link className="lp-btn lp-btn-sm lp-login" to="/login">Log in</Link>
            <Link className="lp-btn lp-btn-sm lp-btn-primary" to="/signup">Get your address</Link>
          </nav>
        </div>
      </header>

      <main>
        <section className="lp-hero-sec">
          <div className="lp-wrap lp-hero">
            <div className="lp-hero-copy">
              <p className="lp-eyebrow lp-reveal">Support and updates, in one place</p>
              <h1 className="lp-reveal" style={delay(1)}>Give your inbox <em>some room.</em></h1>
              <p className="lp-lede lp-reveal" style={delay(2)}>
                Mailroom gives you a dedicated address for every company that writes to you. Support tickets, order updates and replies land in one tidy place, and your personal email stays for what matters.
              </p>
              <div className="lp-cta lp-reveal" style={delay(3)}>
                <Link className="lp-btn lp-btn-primary lp-btn-lg" to="/signup">
                  Get your address <ArrowRight size={18} aria-hidden />
                </Link>
                <a className="lp-btn lp-btn-lg" href="#how" onClick={scrollToId("how")}>See how it works</a>
              </div>
              <ul className="lp-ticks lp-reveal" style={delay(4)}>
                <li><Check size={16} aria-hidden /> Works with any company that can email you</li>
                <li><Check size={16} aria-hidden /> Sign-in and security mail still reaches your personal inbox</li>
                <li><Check size={16} aria-hidden /> Reply to companies without leaving Mailroom</li>
              </ul>
              {showDesktop && (
                <p className="lp-appnote lp-reveal" style={delay(5)}>
                  <a href="#app" onClick={scrollToId("app")}>Also available as a desktop app</a>
                </p>
              )}
            </div>

            <div className="lp-mock-wrap lp-reveal" style={delay(2)}>
              <div className="lp-mock" role="group" aria-label="Example Mailroom inbox">
                <div className="lp-mock-bar">
                  <span className="lp-dots" aria-hidden="true"><i /><i /><i /></span>
                  <code>you@in.mailroom.com.de</code>
                </div>
                <div className="lp-mock-tabs" role="tablist" aria-label="Filter the example inbox">
                  {TABS.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      role="tab"
                      aria-selected={tab === t.id}
                      className={`lp-tab${tab === t.id ? " is-on" : ""}`}
                      onClick={() => setTab(t.id)}
                    >
                      {t.label}<span>{counts[t.id]}</span>
                    </button>
                  ))}
                </div>
                <div className="lp-mock-list" role="tabpanel" key={tab}>
                  {rows.map((m) => (
                    <div key={m.ref} className={`lp-mrow${m.tone === "need" ? " lp-hot" : ""}`}>
                      <i className="lp-stamp" style={{ background: m.color }} aria-hidden="true">{m.co[0]}</i>
                      <div className="lp-mtext"><b>{m.co}</b><small>{m.note}</small></div>
                      <div className="lp-mmeta">
                        <time>{m.at}</time>
                        <span className={`lp-chip lp-${m.tone}`}>{m.chip}</span>
                      </div>
                    </div>
                  ))}
                </div>
                <p className="lp-mock-foot"><b>Newsletters &amp; promotions:</b> 2 handled automatically</p>
              </div>
            </div>
          </div>
        </section>

        <div className="lp-wrap lp-cats lp-reveal">
          <span>Made for mail from</span>
          {["Airlines", "Shops", "Banks", "Utilities", "Couriers"].map((c) => (
            <em key={c} className="lp-pill">{c}</em>
          ))}
        </div>

        <section className="lp-sec">
          <div className="lp-wrap">
            <div className="lp-head lp-reveal">
              <p className="lp-eyebrow">Why Mailroom</p>
              <h2>Your inbox wasn't built for support tickets.</h2>
            </div>
            <div className="lp-compare">
              <div className="lp-cmp lp-bad lp-reveal">
                <h3>Your inbox today</h3>
                <ul>
                  <li><X size={18} aria-hidden /> Support replies buried under promotions</li>
                  <li><X size={18} aria-hidden /> Order updates scattered between receipts and ads</li>
                  <li><X size={18} aria-hidden /> Every company has your personal email</li>
                </ul>
              </div>
              <div className="lp-cmp lp-good lp-reveal" style={delay(1)}>
                <h3>With Mailroom</h3>
                <ul>
                  <li><Check size={18} aria-hidden /> One thread per company, grouped for you</li>
                  <li><Check size={18} aria-hidden /> Needs-reply marked so nothing slips by</li>
                  <li><Check size={18} aria-hidden /> Companies only ever see your Mailroom address</li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        <section id="how" className="lp-sec lp-band">
          <div className="lp-wrap">
            <div className="lp-head lp-reveal">
              <p className="lp-eyebrow">How it works</p>
              <h2>Three steps, then it runs itself.</h2>
            </div>
            <div className="lp-grid lp-three">
              {STEPS.map(([title, text], i) => (
                <article key={title} className="lp-card lp-reveal" style={delay(i)}>
                  <span className="lp-num">{i + 1}</span>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="features" className="lp-sec">
          <div className="lp-wrap">
            <div className="lp-head lp-reveal">
              <p className="lp-eyebrow">What you get</p>
              <h2>Built for the mail you actually have to answer.</h2>
              <p className="lp-sub">Most inboxes bury support threads under promotions. Mailroom keeps the conversations that need you in front.</p>
            </div>
            <div className="lp-grid lp-three">
              {FEATURES.map((f, i) => (
                <article key={f.title} className="lp-card lp-reveal" style={delay(i % 3)}>
                  <span className="lp-ico"><f.icon size={20} aria-hidden /></span>
                  <span className="lp-tag">{f.tag}</span>
                  <h3>{f.title}</h3>
                  <p>{f.text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="lp-sec lp-band">
          <div className="lp-wrap lp-split">
            <div className="lp-reveal">
              <p className="lp-eyebrow">Safer by default</p>
              <h2>Know who's really writing to you.</h2>
              <p className="lp-sub">
                Mailroom checks who sent each message. When it can't confirm a sender, the message is marked Unverified, so you can think twice before you reply or click.
              </p>
              <ul className="lp-checks">
                <li><Check size={18} aria-hidden /> Unverified senders are marked in your list and on the message</li>
                <li><Check size={18} aria-hidden /> Email content is cleaned before it is shown</li>
                <li><Check size={18} aria-hidden /> Sign-in and security mail also reaches your personal email</li>
              </ul>
            </div>
            <div className="lp-trust-card lp-reveal" style={delay(2)} aria-hidden="true">
              <div className="lp-mrow">
                <i className="lp-stamp" style={{ background: "#8a3a2b" }}>S</i>
                <div className="lp-mtext"><b>Skyway Air</b><small>Your refund request is with our team</small></div>
                <div className="lp-mmeta"><time>2h</time></div>
              </div>
              <div className="lp-mrow lp-flag">
                <i className="lp-stamp" style={{ background: "#2a5b8a" }}>P</i>
                <div className="lp-mtext">
                  <b>Parcel &amp; Co <span className="lp-badge">Unverified</span></b>
                  <small>We could not confirm who sent this</small>
                </div>
                <div className="lp-mmeta"><time>5h</time></div>
              </div>
            </div>
          </div>
        </section>

        {showDesktop && (
          <section id="app" className="lp-sec">
            <div className="lp-wrap lp-app lp-reveal">
              <div>
                <p className="lp-eyebrow">Desktop app</p>
                <h2>Mailroom on your desktop.</h2>
                <p className="lp-sub">Keep Mailroom in its own window, away from your browser tabs. Available for Windows, macOS and Linux.</p>
                <DesktopDownload />
              </div>
              <div className="lp-app-art" aria-hidden="true">
                <div className="lp-mock-bar"><span className="lp-dots"><i /><i /><i /></span><code>Mailroom</code></div>
                <div className="lp-app-lines"><i /><i /><i /><i /></div>
              </div>
            </div>
          </section>
        )}

        {hasVideo && (
          <section className="lp-sec lp-band">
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

        <section id="faq" className="lp-sec">
          <div className="lp-wrap lp-faq-wrap">
            <div className="lp-head lp-reveal">
              <p className="lp-eyebrow">Questions</p>
              <h2>Good to know.</h2>
            </div>
            <div className="lp-faq lp-reveal">
              {FAQ.map(([q, a]) => (
                <details key={q}>
                  <summary>{q}</summary>
                  <div className="lp-ans">{a}</div>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="lp-sec lp-sec-last">
          <div className="lp-wrap">
            <div className="lp-final lp-reveal">
              <h2>Ready to give your inbox some room?</h2>
              <p>Create your Mailroom address and use it the next time a company asks for your email.</p>
              <Link className="lp-btn lp-btn-primary lp-btn-lg" to="/signup">
                Get your address <ArrowRight size={18} aria-hidden />
              </Link>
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
              <a href="#how" onClick={scrollToId("how")}>How it works</a>
              <a href="#features" onClick={scrollToId("features")}>What you get</a>
              <a href="#faq" onClick={scrollToId("faq")}>FAQ</a>
              {showDesktop && <a href="#app" onClick={scrollToId("app")}>Download the app</a>}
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