// Emails you when the API goes down and when it comes back.
//
// Runs OUTSIDE the API (GitHub Actions cron) on purpose: a down API can't
// report its own outage. It only reads the status_current view that the
// heartbeat already feeds, so it never pings (or wakes) the API.
//
//   node api/scripts/status-alert.mjs          normal check
//   node api/scripts/status-alert.mjs --test   sends a test email and exits
//
// Needs Node 20+. No dependencies.

const need = (name) => {
  const v = process.env[name];
  if (!v) {
    console.error(`Missing env var ${name}`);
    process.exit(2);
  }
  return v;
};

const SUPABASE_URL = need("SUPABASE_URL").replace(/\/$/, "");
const SUPABASE_SECRET_KEY = need("SUPABASE_SECRET_KEY");
const POSTMARK_SERVER_TOKEN = need("POSTMARK_SERVER_TOKEN");
const ALERT_FROM = need("ALERT_FROM"); // must be a verified Postmark sender
const ALERT_TO = process.env.ALERT_TO || "lightningcyranus@gmail.com";
const STATUS_URL = process.env.STATUS_URL || "";
const STREAM = process.env.POSTMARK_MESSAGE_STREAM || "outbound";

const sbHeaders = {
  apikey: SUPABASE_SECRET_KEY,
  "Content-Type": "application/json",
};

async function sb(path, init = {}) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...init,
    headers: { ...sbHeaders, ...init.headers },
  });
  if (!res.ok) throw new Error(`Supabase ${path} -> ${res.status} ${await res.text()}`);
  return res.status === 204 ? null : res.json();
}

async function sendEmail(subject, text) {
  const res = await fetch("https://api.postmarkapp.com/email", {
    method: "POST",
    headers: {
      "X-Postmark-Server-Token": POSTMARK_SERVER_TOKEN,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      From: ALERT_FROM,
      To: ALERT_TO,
      Subject: subject,
      TextBody: text,
      MessageStream: STREAM,
    }),
  });
  if (!res.ok) throw new Error(`Postmark -> ${res.status} ${await res.text()}`);
}

const link = STATUS_URL ? `\n\nStatus page: ${STATUS_URL}` : "";
const fmt = (iso) => (iso ? new Date(iso).toUTCString() : "unknown");

async function main() {
  if (process.argv.includes("--test")) {
    await sendEmail("[Handy] Test alert", `Alert emails are working.${link}`);
    console.log(`Test email sent to ${ALERT_TO}`);
    return;
  }

  const [current] = await sb("status_current?select=state,last_event_at");
  const [alert] = await sb("status_alert_state?id=eq.1&select=is_open,opened_at");
  const state = current?.state ?? "unknown";
  const isOpen = alert?.is_open ?? false;
  console.log(`state=${state} alertOpen=${isOpen} lastEvent=${current?.last_event_at}`);

  const save = (patch) =>
    sb("status_alert_state?id=eq.1", {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify(patch),
    });

  if (state === "outage" && !isOpen) {
    await sendEmail(
      "[Handy] API is DOWN",
      `No heartbeat from the API since ${fmt(current.last_event_at)}.\n` +
        `That is longer than the 150 second outage threshold, and it was not a clean shutdown.${link}`,
    );
    const now = new Date().toISOString();
    await save({ is_open: true, opened_at: now, last_notified_at: now });
    console.log("Down email sent");
  } else if (state === "operational" && isOpen) {
    await sendEmail(
      "[Handy] API is back up",
      `Heartbeats resumed. The outage started around ${fmt(alert.opened_at)}.${link}`,
    );
    await save({ is_open: false, opened_at: null, last_notified_at: new Date().toISOString() });
    console.log("Recovery email sent");
  }
  // 'restarting', 'idle' and 'unknown' never alert: deploys and free-plan sleep are not outages.
}

main().catch((err) => {
  // A non-zero exit also makes GitHub email you that the workflow itself failed,
  // which covers Supabase or Postmark being unreachable.
  console.error(err);
  process.exit(1);
});