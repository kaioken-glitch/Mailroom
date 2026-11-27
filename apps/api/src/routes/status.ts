import { Router } from "express";
import { env } from "../config/env";

const router = Router();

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

router.get("/", (_req, res) => {
  const commit = process.env.RENDER_GIT_COMMIT?.slice(0, 7) ?? "local";
  const rows: [string, string][] = [
    ["API", "Operational"],
    ["Running for", formatUptime(process.uptime())],
    ["Server time (UTC)", new Date().toUTCString()],
    ["Version", commit],
  ];

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="refresh" content="30">
  <meta name="robots" content="noindex">
  <link rel="icon" href="data:,">
  <title>Mailroom status</title>
  <style>
    :root { color-scheme: light dark; --bg:#f7f8fa; --card:#fff; --line:#e3e6eb; --text:#141821; --muted:#667085; --brand:#0f766e; --ok:#15803d; --ok-bg:#dcfce7; }
    @media (prefers-color-scheme: dark) { :root { --bg:#0f1218; --card:#171b23; --line:#262b36; --text:#e8eaee; --muted:#9aa3b2; --brand:#2dd4bf; --ok:#86efac; --ok-bg:#10281a; } }
    * { box-sizing: border-box; }
    body { margin:0; min-height:100vh; display:grid; place-items:center; padding:1.5rem; background:var(--bg); color:var(--text); font-family: system-ui, -apple-system, "Segoe UI", sans-serif; line-height:1.5; }
    main { width:100%; max-width:26rem; background:var(--card); border:1px solid var(--line); border-radius:14px; padding:1.5rem; }
    .brand { font-size:1.25rem; font-weight:700; color:var(--brand); }
    .pill { display:inline-flex; align-items:center; gap:.5rem; margin:1rem 0; padding:.375rem .875rem; border-radius:999px; background:var(--ok-bg); color:var(--ok); font-weight:600; font-size:.9rem; }
    .dot { width:.5rem; height:.5rem; border-radius:50%; background:currentColor; animation:pulse 2s infinite; }
    @keyframes pulse { 50% { opacity:.3; } }
    @media (prefers-reduced-motion: reduce) { .dot { animation:none; } }
    dl { margin:0; }
    .row { display:flex; justify-content:space-between; gap:1rem; padding:.625rem 0; border-top:1px solid var(--line); font-size:.9rem; }
    dt { color:var(--muted); }
    dd { margin:0; text-align:right; font-weight:500; }
    .links { display:flex; gap:.5rem; margin-top:1.25rem; }
    .links a { flex:1; text-align:center; padding:.5rem; border-radius:8px; font-size:.875rem; font-weight:600; text-decoration:none; border:1px solid var(--line); color:var(--text); }
    .links a.primary { background:var(--brand); border-color:var(--brand); color:var(--bg); }
    small { display:block; margin-top:1rem; text-align:center; color:var(--muted); font-size:.75rem; }
  </style>
</head>
<body>
  <main>
    <span class="brand">Mailroom</span>
    <div><span class="pill"><span class="dot"></span>All systems operational</span></div>
    <dl>
${rows.map(([k, v]) => `      <div class="row"><dt>${escapeHtml(k)}</dt><dd>${escapeHtml(v)}</dd></div>`).join("\n")}
    </dl>
    <div class="links">
      <a class="primary" href="${escapeHtml(env.WEB_ORIGIN)}">Open Mailroom</a>
      <a href="/health">Health JSON</a>
    </div>
    <small>Refreshes every 30 seconds</small>
  </main>
</body>
</html>`;

  res.type("html").send(html);
});

export default router;