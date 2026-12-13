const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("desktop", {
  onAuthCallback: (cb) => ipcRenderer.on("auth-callback", (_e, url) => cb(url)),

  // Durable key-value store for the Supabase session (lives in the main process).
  store: {
    getItem: (key) => ipcRenderer.invoke("store:get", key),
    setItem: (key, value) => ipcRenderer.invoke("store:set", key, value),
    removeItem: (key) => ipcRenderer.invoke("store:remove", key),
  },
});