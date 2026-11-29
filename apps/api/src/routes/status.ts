import { Router } from "express";
import { env } from "../config/env";
import { recentTraffic, type FeedTag } from "../lib/requestFeed";

// Logo mark, drawn once and reused by the header, the favicon and the page backdrop.
const MARK_PATH = "M28.7783 0C30.2444 0.000148801 31.5988 0.769454 32.3262 2.01562L45.1709 24.0215C46.5414 26.3703 46.137 29.3272 44.1836 31.2402L36.4326 38.8281C35.6405 39.5674 34.6309 39.9998 33.543 40H12.4131C11.3332 39.9739 10.3035 39.5916 9.52346 38.8281L1.77248 31.2402C-0.141664 29.3658 -0.560192 26.327 0.785179 24.0215L13.6299 2.01562C14.3574 0.769444 15.7116 1.20118e-05 17.1778 0H28.7783ZM22.9776 3C19.4981 3.00008 16.3172 4.51853 13.9776 7.06641C13.1579 7.99551 12.4802 9.05204 11.9776 10.2031V22.9287C11.9776 26.2815 9.25904 28.9998 5.90627 29C5.04878 28.9999 4.21033 28.8163 3.44143 28.4746C3.5753 28.7061 3.74118 28.924 3.94045 29.1191L5.86037 30.998C5.87552 30.9982 5.89112 31 5.90627 31C10.3636 30.9998 13.9776 27.3861 13.9776 22.9287V8.58691C14.8354 7.50967 15.8482 6.57013 16.9776 5.82324V23.2725C16.9774 28.3506 13.7481 32.6695 9.23244 34.2998L10.794 35.8291C15.613 33.6987 18.9774 28.8803 18.9776 23.2725V4.75781C19.9283 4.36808 20.9339 4.10943 21.9776 4.00781V25.5127C21.9776 30.3409 19.3431 34.7059 15.2383 37H18.7041C20.607 35.3621 22.0789 33.2741 22.9776 30.9258C23.8763 33.2741 25.3481 35.3621 27.251 37H30.7168C26.6119 34.7059 23.9776 30.3409 23.9776 25.5127V4.00781C25.0212 4.10942 26.0268 4.36809 26.9776 4.75781V23.2725C26.9777 28.88 30.3416 33.6985 35.1602 35.8291L36.7217 34.3008C32.2064 32.6699 28.9777 28.3503 28.9776 23.2725V5.82324C30.1069 6.57013 31.1197 7.50967 31.9776 8.58691V22.9287C31.9776 27.3861 35.5915 30.9998 40.0489 31C40.064 31 40.0796 30.9981 40.0947 30.998L42.0156 29.1191C42.2147 28.9242 42.379 28.7058 42.5127 28.4746C41.7441 28.8161 40.9061 28.9999 40.0489 29C36.696 28.9998 33.9776 26.2816 33.9776 22.9287V10.2012C33.5377 9.19446 32.9629 8.26081 32.2774 7.4209C29.9449 4.66304 26.6111 3.00012 22.9776 3ZM6.97756 19.459V23.5859L5.45608 22.0645L4.41409 23.8506L5.5635 25C6.82343 26.2595 8.97744 25.3675 8.97756 23.5859V16.0332L6.97756 19.459ZM36.9776 23.5859C36.9777 25.3675 39.1317 26.2596 40.3916 25L41.541 23.8496L40.4981 22.0635L38.9776 23.5859V19.458L36.9776 16.0312V23.5859Z";

const FAVICON = `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 47 40"><path fill="#0f766e" fill-rule="evenodd" clip-rule="evenodd" d="${MARK_PATH}"/></svg>`,
)}`;

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);

function formatUptime(seconds: number): string {
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (d) return `${d}d ${h}h`;
  if (h) return `${h}h ${m}m`;
  if (m) return `${m}m`;
  return "under a minute";
}

const timeFmt = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
  timeZone: "UTC",
});
const dateFmt = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

const TERMINAL_LINES = 10;
const TAG_WORDS: Record<FeedTag, string> = {
  ok: "ok", reject: "reject", miss: "miss", denied: "denied", limited: "limited", probe: "probe", error: "error",
};

function renderTerminal(): string {
  const traffic = recentTraffic(TERMINAL_LINES);
  const row = (cls: string, time: number, method: string, path: string, status: string, ms: string, who: string) =>
    `<li class="ln ${cls}"><time>${timeFmt.format(time)}</time><b>${escapeHtml(method)}</b><span class="path">${escapeHtml(path)}</span><span class="st">${escapeHtml(status)}</span><span class="ms">${escapeHtml(ms)}</span><span class="who">${escapeHtml(who)}</span></li>`;

  const rows = traffic.map((e) => row(e.tag, e.at, e.method, e.path, `${e.status} ${TAG_WORDS[e.tag]}`, `${e.ms}ms`, `#${e.who}`));
  // Until there is a full screen of traffic, start the log with the real boot time.
  if (traffic.length < TERMINAL_LINES) {
    rows.unshift(row("sys", Date.now() - process.uptime() * 1000, "SYS", "api started", "up", "", ""));
  }
  return rows.join("\n          ");
}

const STYLES = `
  :root {
    color-scheme: light dark;
    --bg: #f4f8f7; --surface: #ffffff; --line: #dce7e5;
    --text: #12201f; --muted: #587270;
    --brand: #0f766e; --on-brand: #ffffff; --ok: #1b7f46;
    --mark-opacity: 0.06;
    --font: "Figtree", system-ui, -apple-system, "Segoe UI", sans-serif;
  }
  @media (prefers-color-scheme: dark) {
    :root {
      --bg: #0b1514; --surface: #122120; --line: #223634;
      --text: #e6f2f0; --muted: #93aeab;
      --brand: #2dd4bf; --on-brand: #04211d; --ok: #7fdca3;
      --mark-opacity: 0.08;
    }
  }
  * { box-sizing: border-box; }
  html { background: var(--bg); -webkit-text-size-adjust: 100%; }
  body { margin: 0; background: var(--bg); color: var(--text); font-family: var(--font); line-height: 1.5; -webkit-tap-highlight-color: transparent; }
  a { color: inherit; }
  :focus-visible { outline: 2px solid var(--brand); outline-offset: 3px; border-radius: 6px; }
  .defs { position: absolute; width: 0; height: 0; overflow: hidden; }

  /* time until the next automatic refresh */
  .refresh { position: fixed; top: env(safe-area-inset-top, 0px); left: 0; right: 0; z-index: 20; height: 2px; background: var(--brand); transform-origin: left; transform: scaleX(0); animation: fill 30s linear forwards; }
  @keyframes fill { to { transform: scaleX(1); } }

  .shell { position: relative; display: flex; flex-direction: column; min-height: 100vh; min-height: 100dvh; overflow: clip; padding: env(safe-area-inset-top, 0px) env(safe-area-inset-right, 0px) env(safe-area-inset-bottom, 0px) env(safe-area-inset-left, 0px); }
  .wrap { position: relative; z-index: 1; width: 100%; max-width: 72rem; margin-inline: auto; padding-inline: clamp(1.25rem, 4vw, 2rem); }
  .mark-bg { position: absolute; z-index: 0; top: 10%; right: -14%; width: min(56rem, 130vw); aspect-ratio: 47 / 40; height: auto; color: var(--brand); fill: currentColor; opacity: var(--mark-opacity); pointer-events: none; }

  /* header */
  .bar .wrap { display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding-block: 1.25rem; }
  .brand { display: inline-flex; align-items: center; gap: 0.625rem; min-width: 0; }
  .logo { height: 28px; width: auto; aspect-ratio: 47 / 40; color: var(--brand); fill: currentColor; flex-shrink: 0; }
  .brand-name { font-size: 1.125rem; font-weight: 700; letter-spacing: -0.01em; }
  .brand-sub { margin-left: 0.125rem; padding-left: 0.75rem; border-left: 1px solid var(--line); color: var(--muted); font-weight: 500; }
  .btn { display: inline-flex; align-items: center; min-height: 44px; padding: 0 1.125rem; border-radius: 10px; background: var(--brand); color: var(--on-brand); font-size: 0.9375rem; font-weight: 600; text-decoration: none; white-space: nowrap; transition: filter 0.15s, transform 0.15s; }
  .btn:hover { filter: brightness(1.08); }
  .btn:active { transform: scale(0.97); }

  /* hero */
  main { position: relative; z-index: 1; flex: 1; display: flex; flex-direction: column; }
  .hero { display: grid; grid-template-columns: minmax(0, 1fr); gap: 2.5rem; padding-block: clamp(2.5rem, 13vh, 8rem) clamp(2rem, 5vh, 3.5rem); }
  h1 { margin: 0; max-width: 16ch; font-size: clamp(2.5rem, 8vw, 5.25rem); font-weight: 700; line-height: 1.02; letter-spacing: -0.035em; text-wrap: balance; }
  .dot { position: relative; display: inline-block; width: 0.3em; height: 0.3em; margin-right: 0.28em; border-radius: 50%; background: var(--ok); vertical-align: 0.16em; }
  .dot::after { content: ""; position: absolute; inset: 0; border-radius: 50%; background: var(--ok); animation: ring 2.4s ease-out infinite; }
  @keyframes ring { from { transform: scale(1); opacity: 0.5; } to { transform: scale(2.8); opacity: 0; } }
  .lede { margin: 1.25rem 0 0; max-width: 34rem; color: var(--muted); font-size: clamp(1.0625rem, 2.2vw, 1.25rem); }

  /* details */
  .details { margin-top: auto; padding-bottom: clamp(2rem, 6vh, 3.5rem); }
  .stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); margin: 0; background: var(--surface); background: color-mix(in srgb, var(--surface) 88%, transparent); -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px); border: 1px solid var(--line); border-radius: 16px; }
  .stat { min-width: 0; padding: 1.25rem 1.5rem; }
  .stat + .stat { border-left: 1px solid var(--line); }
  dt { color: var(--muted); font-size: 0.875rem; }
  dd { margin: 0.25rem 0 0; font-size: clamp(1.25rem, 2.6vw, 1.75rem); font-weight: 600; letter-spacing: -0.015em; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
  dd .sub { display: block; margin-top: 0.125rem; color: var(--muted); font-size: 0.8125rem; font-weight: 400; letter-spacing: 0; }
  dd.code { font-family: ui-monospace, "SF Mono", Menlo, Consolas, monospace; font-size: clamp(1.125rem, 2.3vw, 1.5rem); letter-spacing: 0; }

  /* footer */
  footer { position: relative; z-index: 1; border-top: 1px solid var(--line); }
  footer .wrap { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0.5rem 1.5rem; padding-block: 1.25rem; color: var(--muted); font-size: 0.875rem; }
  footer a { color: var(--text); text-underline-offset: 3px; }


  /* live traffic terminal: stays dark in both themes */
  .term { min-width: 0; overflow: hidden; background: #0a1211; border: 1px solid #1d302d; border-radius: 14px; color: #cfe3df; font-family: ui-monospace, "SF Mono", Menlo, Consolas, monospace; font-size: 0.78125rem; line-height: 1.6; }
  .term-bar { display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: 0.625rem 1rem; border-bottom: 1px solid #1d302d; color: #7e9a96; font-size: 0.75rem; }
  .term-title { color: #cfe3df; font-weight: 600; }
  .term-body { margin: 0; padding: 0.75rem 1rem 1rem; list-style: none; }
  .ln { display: grid; grid-template-columns: 8ch 6ch minmax(0, 1fr) 11ch 6ch 5ch; gap: 0 0.625rem; align-items: baseline; padding: 0.0625rem 0; white-space: nowrap; }
  .ln time, .ln .ms, .ln .who { color: #7e9a96; }
  .ln b { color: #9fc3bd; font-weight: 600; }
  .ln .path { overflow: hidden; text-overflow: ellipsis; }
  .ln .ms { text-align: right; }
  .ln.ok .st, .ln.sys .st { color: #6ee7a8; }
  .ln.reject .st, .ln.miss .st { color: #fbbf24; }
  .ln.denied .st, .ln.limited .st { color: #fb923c; }
  .ln.probe .st, .ln.error .st { color: #ff8a8a; }
  .ln.probe .path, .ln.error .path { color: #ffb4b4; }
  .ln.prompt { display: block; color: #7e9a96; }
  .ln.prompt + .ln:not(.prompt) { margin-top: 0.25rem; }
  .cursor { display: inline-block; width: 0.55em; height: 1.05em; vertical-align: text-bottom; background: #6ee7a8; animation: blink 1.1s steps(1) infinite; }
  @keyframes blink { 50% { opacity: 0; } }
  .term-foot { margin: 0; padding: 0.625rem 1rem; border-top: 1px solid #1d302d; color: #7e9a96; font-family: var(--font); font-size: 0.75rem; line-height: 1.5; }

  @media (min-width: 1000px) {
    .hero { grid-template-columns: minmax(0, 1fr) minmax(0, 35rem); align-items: center; gap: 3rem; }
    h1 { font-size: clamp(2.5rem, 5.2vw, 4.75rem); }
  }

  @media (max-width: 860px) {
    .stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .stat:nth-child(3) { border-left: 0; }
    .stat:nth-child(n + 3) { border-top: 1px solid var(--line); }
    .mark-bg { top: 22%; right: -35%; opacity: calc(var(--mark-opacity) * 0.7); }
  }
  @media (max-width: 560px) {
    .term { font-size: 0.75rem; }
    .ln { grid-template-columns: 6ch minmax(0, 1fr) 11ch; }
    .ln time, .ln .ms, .ln .who { display: none; }
  }
  @media (max-width: 420px) {
    .logo { height: 24px; }
    .brand-sub { display: none; }
    .stat { padding: 1rem; }
  }
  @media (prefers-reduced-motion: reduce) {
    .refresh { display: none; }
    .dot::after { display: none; }
    .cursor { animation: none; }
    .btn { transition: none; }
  }
`;

/** Production keeps this page tiny: the live terminal moved to the admin page. */
function renderMinimal(): string {
  const webOrigin = escapeHtml(env.WEB_ORIGIN);
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="robots" content="noindex">
  <meta name="theme-color" content="#f4f8f7" media="(prefers-color-scheme: light)">
  <meta name="theme-color" content="#0b1514" media="(prefers-color-scheme: dark)">
  <link rel="icon" href="${FAVICON}">
  <title>Mailroom API</title>
  <style>
    :root { color-scheme: light dark; --bg: #f4f8f7; --text: #12201f; --muted: #587270; --brand: #0f766e; --ok: #1b7f46; }
    @media (prefers-color-scheme: dark) { :root { --bg: #0b1514; --text: #e6f2f0; --muted: #93aeab; --brand: #2dd4bf; --ok: #7fdca3; } }
    html, body { height: 100%; margin: 0; }
    body { display: grid; place-items: center; padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left); background: var(--bg); color: var(--text); font: 16px/1.5 "Figtree", system-ui, -apple-system, "Segoe UI", sans-serif; }
    main { padding: 1.5rem; text-align: center; }
    h1 { margin: 0; font-size: 1.5rem; letter-spacing: -0.02em; }
    .dot { display: inline-block; width: 0.55em; height: 0.55em; margin-right: 0.5em; border-radius: 50%; background: var(--ok); vertical-align: 0.05em; }
    p { margin: 0.5rem 0 0; color: var(--muted); }
    a { color: var(--brand); text-underline-offset: 3px; }
  </style>
</head>
<body>
  <main>
    <h1><span class="dot" aria-hidden="true"></span>API is up</h1>
    <p><a href="${webOrigin}/status">View Mailroom status</a></p>
  </main>
</body>
</html>`;
}

/** `minimal` is the production page. Local development keeps the full status page with the live terminal. */
export function createStatusRouter(minimal = env.NODE_ENV === "production"): Router {
  const router = Router();

  router.get("/", (_req, res) => {
    if (minimal) {
      res.type("html").send(renderMinimal());
      return;
    }

    const now = new Date();
    const commit = process.env.RENDER_GIT_COMMIT?.slice(0, 7) ?? "local";
    const environment = env.NODE_ENV.charAt(0).toUpperCase() + env.NODE_ENV.slice(1);
    const webOrigin = escapeHtml(env.WEB_ORIGIN);

    const html = `<!doctype html>
  <html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <meta http-equiv="refresh" content="30">
    <meta name="robots" content="noindex">
    <meta name="theme-color" content="#f4f8f7" media="(prefers-color-scheme: light)">
    <meta name="theme-color" content="#0b1514" media="(prefers-color-scheme: dark)">
    <link rel="icon" href="${FAVICON}">
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700&display=swap">
    <title>Mailroom status</title>
    <style>${STYLES}</style>
  </head>
  <body>
    <div class="refresh" aria-hidden="true"></div>
    <svg class="defs" aria-hidden="true" focusable="false"><symbol id="mark" viewBox="0 0 47 40"><path fill-rule="evenodd" clip-rule="evenodd" d="${MARK_PATH}"/></symbol></svg>
    <div class="shell">
      <svg class="mark-bg" viewBox="0 0 47 40" aria-hidden="true" focusable="false"><use href="#mark"/></svg>

      <header class="bar">
        <div class="wrap">
          <div class="brand">
            <svg class="logo" viewBox="0 0 47 40" aria-hidden="true" focusable="false"><use href="#mark"/></svg>
            <span class="brand-name">Mailroom</span>
            <span class="brand-sub">Status</span>
          </div>
          <a class="btn" href="${webOrigin}">Open Mailroom</a>
        </div>
      </header>

      <main>
        <section class="hero wrap">
          <div class="hero-copy">
            <h1><span class="dot" aria-hidden="true"></span>All systems operational</h1>
            <p class="lede">Mailroom is up and handling requests normally.</p>
          </div>
          <div class="term" role="region" aria-label="Recent traffic, with private details masked">
            <div class="term-bar"><span class="term-title">mailroom-api</span><span>live traffic</span></div>
            <ol class="term-body">
              <li class="ln prompt">$ tail -f traffic.log</li>
            ${renderTerminal()}
              <li class="ln prompt">$ <i class="cursor"></i></li>
            </ol>
            <p class="term-foot">Visitors appear as short anonymous tags. IP addresses, ids and query strings are masked.</p>
          </div>
        </section>

        <section class="details wrap" aria-label="Server details">
          <dl class="stats">
            <div class="stat"><dt>Running for</dt><dd>${escapeHtml(formatUptime(process.uptime()))}</dd></div>
            <div class="stat"><dt>Version</dt><dd class="code">${escapeHtml(commit)}</dd></div>
            <div class="stat"><dt>Environment</dt><dd>${escapeHtml(environment)}</dd></div>
            <div class="stat"><dt>Server time</dt><dd>${escapeHtml(timeFmt.format(now))} UTC<span class="sub">${escapeHtml(dateFmt.format(now))}</span></dd></div>
          </dl>
        </section>
      </main>

      <footer>
        <div class="wrap">
          <span>Refreshes every 30 seconds</span>
          <a href="/health">Health check (JSON)</a>
        </div>
      </footer>
    </div>
  </body>
  </html>`;

    res.type("html").send(html);
  });

  return router;
}

export default createStatusRouter();