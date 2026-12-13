const { app, BrowserWindow, Menu, shell, protocol, net, session, ipcMain, safeStorage } = require("electron");
const { pathToFileURL } = require("url");
const path = require("path");
const fs = require("fs");

// true = bundled build, false = load the live site
const USE_LIVE_SITE = false;

const debug = !app.isPackaged || process.env.MAILROOM_DEBUG === "1";

const LIVE_ORIGIN = "https://mailroom.com.de";

// Never log the part of a URL after "#": OAuth puts access and refresh tokens there.
const noHash = (u) => String(u || "").split("#")[0];

// Serve the bundle from a real origin (app://mailroom) instead of file://,
// so localStorage (the Supabase session) is stable and persistent.
protocol.registerSchemesAsPrivileged([
  {
    scheme: "app",
    privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true },
  },
]);

let win = null;
let pendingUrl = null;
let flushed = false;

if (process.defaultApp) {
  if (process.argv.length >= 2) {
    app.setAsDefaultProtocolClient("mailroom", process.execPath, [path.resolve(process.argv[1])]);
  }
} else {
  app.setAsDefaultProtocolClient("mailroom");
}

// ---- durable auth store -------------------------------------------------------------------
// The Supabase session lives in a file written by the main process (encrypted with the OS keychain
// when available) instead of the renderer's localStorage. Every write hits the disk immediately, so
// a quit, crash or update can't lose a rotated refresh token and sign you out.
//
// Failures are LOUD on purpose: a rejected or failed write throws, so the renderer (and Supabase)
// sees the error instead of believing the session was saved.

const STORE_KEY = /^[\w.\-]{1,200}$/;
const STORE_MAX = 64 * 1024; // per value
const storeFile = () => path.join(app.getPath("userData"), "auth-store.bin");

// Tiny diagnostic log (never writes values or tokens): <userData>\mailroom.log
function log(msg) {
  try {
    const dir = app.getPath("userData");
    fs.mkdirSync(dir, { recursive: true });
    const f = path.join(dir, "mailroom.log");
    try { if (fs.statSync(f).size > 200 * 1024) fs.writeFileSync(f, ""); } catch {}
    fs.appendFileSync(f, `${new Date().toISOString()} ${msg}\n`);
  } catch {}
}

function reject(msg) {
  log(msg);
  throw new Error(msg);
}

// Keep an unreadable store instead of letting the next write overwrite it.
function setAside(reason) {
  try {
    const bad = storeFile() + ".bad";
    fs.renameSync(storeFile(), bad);
    log(`${reason}; kept the old file as ${path.basename(bad)}`);
  } catch (err) {
    log(`${reason}; could not set the file aside: ${err.message}`);
  }
}

function readStore() {
  let buf;
  try {
    buf = fs.readFileSync(storeFile());
  } catch (err) {
    if (err.code !== "ENOENT") log(`store read failed: ${err.message}`);
    return {};
  }
  try {
    const kind = String.fromCharCode(buf[0]);
    const body = buf.subarray(1);
    if (kind === "E") {
      if (!safeStorage.isEncryptionAvailable()) {
        setAside("store is encrypted but encryption is unavailable");
        return {};
      }
      return JSON.parse(safeStorage.decryptString(body));
    }
    return JSON.parse(body.toString("utf8"));
  } catch (err) {
    setAside(`store unreadable (${err.message})`);
    return {};
  }
}

function writeStore(obj) {
  const json = JSON.stringify(obj);
  const enc = safeStorage.isEncryptionAvailable();
  const data = Buffer.concat([Buffer.from(enc ? "E" : "P"), enc ? safeStorage.encryptString(json) : Buffer.from(json)]);
  const tmp = storeFile() + ".tmp";
  try {
    fs.writeFileSync(tmp, data);
    fs.renameSync(tmp, storeFile()); // atomic: never a half-written file
  } catch (err) {
    // Antivirus or a sync tool can briefly lock the file; fall back to a direct write.
    log(`atomic write failed (${err.message}); writing directly`);
    fs.writeFileSync(storeFile(), data);
  }
}

// Only our own pages may touch the store.
function trusted(e) {
  const url = (e.senderFrame && e.senderFrame.url) || (e.sender && e.sender.getURL()) || "";
  const ok = url.startsWith("app://mailroom") || (USE_LIVE_SITE && url.startsWith("https://mailroom.com.de"));
  if (!ok) log(`store call denied from "${url}"`);
  return ok;
}

ipcMain.handle("store:get", (e, key) => {
  if (!trusted(e)) reject("store:get denied (untrusted page)");
  if (!STORE_KEY.test(key)) reject(`store:get bad key "${String(key).slice(0, 60)}"`);
  const v = readStore()[key] ?? null;
  log(`store:get ${key} -> ${v === null ? "miss" : "hit"}`);
  return v;
});

ipcMain.handle("store:set", (e, key, value) => {
  if (!trusted(e)) reject("store:set denied (untrusted page)");
  if (!STORE_KEY.test(key) || typeof value !== "string" || value.length > STORE_MAX) {
    reject(`store:set rejected key "${String(key).slice(0, 60)}" (${typeof value === "string" ? `len ${value.length}` : typeof value})`);
  }
  try {
    const s = readStore();
    s[key] = value;
    writeStore(s);
    // Read it back: a write that didn't stick must not look like success.
    if (readStore()[key] !== value) throw new Error("read-back did not match what was written");
    log(`store:set ${key} ok (len ${value.length})`);
  } catch (err) {
    log(`store:set ${key} FAILED: ${err.message}`);
    throw err;
  }
});

ipcMain.handle("store:remove", (e, key) => {
  if (!trusted(e)) reject("store:remove denied (untrusted page)");
  if (!STORE_KEY.test(key)) reject(`store:remove bad key "${String(key).slice(0, 60)}"`);
  try {
    const s = readStore();
    delete s[key];
    writeStore(s);
    log(`store:remove ${key} ok`);
  } catch (err) {
    log(`store:remove ${key} FAILED: ${err.message}`);
    throw err;
  }
});

// ---- deep links -----------------------------------------------------------------------------

function handleUrl(url) {
  if (!url || !url.startsWith("mailroom://")) return;
  if (!win) { pendingUrl = url; return; }
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
  win.webContents.send("auth-callback", url);
}

function registerAppProtocol() {
  const root = app.isPackaged
    ? path.join(__dirname, "web-dist")
    : path.join(__dirname, "../web/dist");

  protocol.handle("app", (req) => {
    const { pathname } = new URL(req.url);
    let file = path.normalize(path.join(root, decodeURIComponent(pathname)));

    // block path traversal
    const rel = path.relative(root, file);
    if (rel.startsWith("..") || path.isAbsolute(rel)) {
      return new Response("forbidden", { status: 403 });
    }

    // SPA fallback: extensionless routes get index.html, missing assets stay 404
    const exists = fs.existsSync(file) && fs.statSync(file).isFile();
    if (!exists) {
      if (path.extname(file)) return new Response("not found", { status: 404 });
      file = path.join(root, "index.html");
    }
    return net.fetch(pathToFileURL(file).toString());
  });
}

function createWindow() {
  win = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    title: "Mailroom",
    icon: path.join(__dirname, "icon.png"),
    backgroundColor: "#0a0f1f",
    autoHideMenuBar: true,
    show: false, // shown on ready-to-show, no blank frame
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      spellcheck: false,
    },
  });

  win.once("ready-to-show", () => win && win.show());

  // Keep the title as "Mailroom" instead of the page's long <title>
  win.on("page-title-updated", (e) => e.preventDefault());

  if (debug) {
    win.webContents.on("console-message", (e) => {
      console.log(`[renderer ${e.level}] ${e.message} (${noHash(e.sourceId)}:${e.lineNumber})`);
    });
  }
  win.webContents.on("did-fail-load", (_e, code, desc, url) => {
    console.log(`[load failed] ${code} ${desc} ${noHash(url)}`);
  });
  win.webContents.on("render-process-gone", (_e, d) => console.log("[renderer gone]", d.reason));

  if (USE_LIVE_SITE) {
    win.loadURL("https://mailroom.com.de");
  } else {
    win.loadURL("app://mailroom/");
  }

  // Sign-in (Google / email links) can send the window to https://mailroom.com.de/... with the session
  // in the #fragment, because Supabase falls back to its Site URL. Keep the app on app://mailroom so
  // the page is trusted and the session is saved: same path, query and fragment, our own origin.
  const stayOnApp = (e, url) => {
    if (USE_LIVE_SITE) return;
    let u;
    try { u = new URL(url); } catch { return; }
    if (u.origin !== LIVE_ORIGIN) return;
    e.preventDefault();
    log(`redirected ${u.origin}${u.pathname} to app://mailroom (fragment ${u.hash ? "kept" : "none"})`);
    win.loadURL("app://mailroom" + u.pathname + u.search + u.hash);

    // The hash router reads "#access_token=..." as a page and renders nothing. Supabase clears the
    // fragment (history.replaceState, which the router doesn't see) once it has saved the session,
    // so reload once at that point. A proper fix belongs in the web app's startup; this is the stopgap.
    if (/access_token=/.test(u.hash)) {
      const onInPage = (_ev, navUrl) => {
        if (/access_token=/.test(navUrl)) return;
        win.webContents.removeListener("did-navigate-in-page", onInPage);
        log("sign-in fragment consumed; reloading once");
        setTimeout(() => { if (win && !win.isDestroyed()) win.webContents.reload(); }, 800);
      };
      win.webContents.on("did-navigate-in-page", onInPage);
    }
  };
  win.webContents.on("will-navigate", stayOnApp);
  win.webContents.on("will-redirect", stayOnApp);

  // Shortcuts that lived in the removed menu
  win.webContents.on("before-input-event", (event, input) => {
    if (input.type !== "keyDown") return;
    const ctrl = input.control || input.meta;
    if (input.key === "F5" || (ctrl && input.key.toLowerCase() === "r")) {
      win.webContents.reload();
      event.preventDefault();
    } else if (debug && (input.key === "F12" || (ctrl && input.shift && input.key.toLowerCase() === "i"))) {
      win.webContents.toggleDevTools();
      event.preventDefault();
    }
  });

  win.webContents.on("did-finish-load", () => {
    if (pendingUrl) { win.webContents.send("auth-callback", pendingUrl); pendingUrl = null; }
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: "deny" };
  });

  win.on("closed", () => { win = null; });
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", (_e, argv) => {
    handleUrl(argv.find((a) => a.startsWith("mailroom://")));
  });

  app.on("open-url", (e, url) => {
    e.preventDefault();
    handleUrl(url);
  });

  // Write session storage + cookies to disk before exiting
  app.on("before-quit", (e) => {
    if (flushed) return;
    e.preventDefault();
    flushed = true;
    const s = session.defaultSession;
    s.flushStorageData();
    s.cookies.flushStore().finally(() => app.quit());
  });

  app.whenReady().then(() => {
    // First line of the log says where the data lives, which build is running, and whether
    // the OS keychain encryption is available.
    log(
      `start v4 | userData=${app.getPath("userData")} | packaged=${app.isPackaged} | ` +
        `encryption=${safeStorage.isEncryptionAvailable()} | store=${fs.existsSync(storeFile()) ? "exists" : "none"}`
    );

    // No menu bar on Windows and Linux. macOS keeps its menu (copy/paste and quit need it).
    if (process.platform !== "darwin") Menu.setApplicationMenu(null);

    if (!USE_LIVE_SITE) registerAppProtocol();

    pendingUrl = process.argv.find((a) => a.startsWith("mailroom://")) ?? null;
    createWindow();
    app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
  });

  app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
}