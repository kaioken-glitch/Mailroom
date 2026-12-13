const { app, BrowserWindow, Menu, shell, protocol, net, session, ipcMain, safeStorage } = require("electron");
const { pathToFileURL } = require("url");
const path = require("path");
const fs = require("fs");

// true = bundled build, false = load the live site
const USE_LIVE_SITE = false;

const debug = !app.isPackaged || process.env.MAILROOM_DEBUG === "1";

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

const STORE_KEY = /^[\w.\-]{1,200}$/;
const STORE_MAX = 64 * 1024; // per value
const storeFile = () => path.join(app.getPath("userData"), "auth-store.bin");

function readStore() {
  try {
    const buf = fs.readFileSync(storeFile());
    const kind = String.fromCharCode(buf[0]);
    const body = buf.subarray(1);
    if (kind === "E") {
      if (!safeStorage.isEncryptionAvailable()) return {};
      return JSON.parse(safeStorage.decryptString(body));
    }
    return JSON.parse(body.toString("utf8"));
  } catch {
    return {};
  }
}

function writeStore(obj) {
  const json = JSON.stringify(obj);
  const enc = safeStorage.isEncryptionAvailable();
  const data = Buffer.concat([Buffer.from(enc ? "E" : "P"), enc ? safeStorage.encryptString(json) : Buffer.from(json)]);
  const tmp = storeFile() + ".tmp";
  fs.writeFileSync(tmp, data);
  fs.renameSync(tmp, storeFile()); // atomic: never a half-written file
}

// Only our own pages may touch the store.
function trusted(e) {
  const url = e.senderFrame ? e.senderFrame.url : "";
  return url.startsWith("app://mailroom") || (USE_LIVE_SITE && url.startsWith("https://mailroom.com.de"));
}

ipcMain.handle("store:get", (e, key) => {
  if (!trusted(e) || !STORE_KEY.test(key)) return null;
  return readStore()[key] ?? null;
});
ipcMain.handle("store:set", (e, key, value) => {
  if (!trusted(e) || !STORE_KEY.test(key) || typeof value !== "string" || value.length > STORE_MAX) return;
  const s = readStore();
  s[key] = value;
  writeStore(s);
});
ipcMain.handle("store:remove", (e, key) => {
  if (!trusted(e) || !STORE_KEY.test(key)) return;
  const s = readStore();
  delete s[key];
  writeStore(s);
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
      console.log(`[renderer ${e.level}] ${e.message} (${e.sourceId}:${e.lineNumber})`);
    });
  }
  win.webContents.on("did-fail-load", (_e, code, desc, url) => {
    console.log(`[load failed] ${code} ${desc} ${url}`);
  });
  win.webContents.on("render-process-gone", (_e, d) => console.log("[renderer gone]", d.reason));

  if (USE_LIVE_SITE) {
    win.loadURL("https://mailroom.com.de");
  } else {
    win.loadURL("app://mailroom/");
  }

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
    // No menu bar on Windows and Linux. macOS keeps its menu (copy/paste and quit need it).
    if (process.platform !== "darwin") Menu.setApplicationMenu(null);

    if (!USE_LIVE_SITE) registerAppProtocol();

    pendingUrl = process.argv.find((a) => a.startsWith("mailroom://")) ?? null;
    createWindow();
    app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
  });

  app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
}