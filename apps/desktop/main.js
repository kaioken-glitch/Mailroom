const { app, BrowserWindow, Menu, shell } = require("electron");
const path = require("path");

// true = bundled build, false = load the live site
const USE_LIVE_SITE = false;

let win = null;
let pendingUrl = null;

if (process.defaultApp) {
  if (process.argv.length >= 2) {
    app.setAsDefaultProtocolClient("mailroom", process.execPath, [path.resolve(process.argv[1])]);
  }
} else {
  app.setAsDefaultProtocolClient("mailroom");
}

function handleUrl(url) {
  if (!url || !url.startsWith("mailroom://")) return;
  if (!win) { pendingUrl = url; return; }
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
  win.webContents.send("auth-callback", url);
}

function createWindow() {
  win = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    title: "Mailroom",
    icon: path.join(__dirname, "icon.png"),
    backgroundColor: "#0a0f1f", // matches the app, avoids a white flash on start
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  // Keep the title as "Mailroom" instead of the page's long <title>
  win.on("page-title-updated", (e) => e.preventDefault());

  win.webContents.on("console-message", (e) => {
    console.log(`[renderer ${e.level}] ${e.message} (${e.sourceId}:${e.lineNumber})`);
  });
  win.webContents.on("did-fail-load", (_e, code, desc, url) => {
    console.log(`[load failed] ${code} ${desc} ${url}`);
  });
  win.webContents.on("render-process-gone", (_e, d) => console.log("[renderer gone]", d.reason));

  if (USE_LIVE_SITE) {
    win.loadURL("https://mailroom.com.de");
  } else {
    const indexPath = app.isPackaged
      ? path.join(__dirname, "web-dist", "index.html")
      : path.join(__dirname, "../web/dist/index.html");
    win.loadFile(indexPath);
  }

  // Shortcuts that lived in the removed menu
  const debug = !app.isPackaged || process.env.MAILROOM_DEBUG === "1";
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

  app.whenReady().then(() => {
    // No menu bar on Windows and Linux. macOS keeps its menu (copy/paste and quit need it).
    if (process.platform !== "darwin") Menu.setApplicationMenu(null);

    pendingUrl = process.argv.find((a) => a.startsWith("mailroom://")) ?? null;
    createWindow();
    app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
  });

  app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
}