const { contextBridge, ipcRenderer } = require("electron");

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld("electronAPI", {
  // Window controls
  minimize: () => ipcRenderer.invoke("window-minimize"),
  maximize: () => ipcRenderer.invoke("window-maximize"),
  close: () => ipcRenderer.invoke("window-close"),
  fullscreen: () => ipcRenderer.invoke("window-fullscreen"),
  getWindowState: () => ipcRenderer.invoke("get-window-state"),

  // Listen for window state changes
  onWindowStateChanged: (callback) => {
    const handler = (event, state) => callback(state);
    ipcRenderer.on("window-state-changed", handler);
    // Return cleanup function
    return () => ipcRenderer.removeListener("window-state-changed", handler);
  },

  // Platform detection
  platform: process.platform,
});
