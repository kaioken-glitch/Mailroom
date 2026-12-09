const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("desktop", {
  onAuthCallback: (cb) => ipcRenderer.on("auth-callback", (_e, url) => cb(url)),
});