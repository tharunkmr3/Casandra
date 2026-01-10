const { app, BrowserWindow, ipcMain, session } = require("electron");
const path = require("path");

// Handle creating/removing shortcuts on Windows when installing/uninstalling.
try {
  if (require.resolve("electron-squirrel-startup")) {
    if (require("electron-squirrel-startup")) {
      app.quit();
    }
  }
} catch (e) {
  // electron-squirrel-startup not installed, skip
}

const isDev = process.env.NODE_ENV === "development" || !app.isPackaged;

let mainWindow;

// Get the appropriate icon based on platform
function getIconPath() {
  const iconName = process.platform === "win32" ? "icon.ico" : "icon.png";
  if (isDev) {
    return path.join(__dirname, "../public", iconName);
  }
  return path.join(__dirname, "../out", iconName);
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    frame: false, // Frameless for custom titlebar
    transparent: false,
    titleBarStyle: "hidden", // Hide default titlebar but keep traffic lights on macOS
    trafficLightPosition: { x: 12, y: 10 }, // Position traffic lights
    backgroundColor: "#1a1a1a",
    icon: getIconPath(),
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      nodeIntegration: false,
      contextIsolation: true,
    },
    show: false, // Don't show until ready
  });

  // Show window when ready to prevent visual flash
  mainWindow.once("ready-to-show", () => {
    mainWindow.show();
  });

  // Load the app
  if (isDev) {
    // In development, load from Next.js dev server
    mainWindow.loadURL("http://localhost:3000");
    // Open DevTools in development
    mainWindow.webContents.openDevTools({ mode: "detach" });
  } else {
    // In production, load the built app
    mainWindow.loadURL(`file://${path.join(__dirname, "../out/index.html")}`);
  }

  // Handle window state changes
  mainWindow.on("maximize", () => {
    mainWindow.webContents.send("window-state-changed", { isMaximized: true });
  });

  mainWindow.on("unmaximize", () => {
    mainWindow.webContents.send("window-state-changed", { isMaximized: false });
  });

  mainWindow.on("enter-full-screen", () => {
    mainWindow.webContents.send("window-state-changed", { isFullscreen: true });
  });

  mainWindow.on("leave-full-screen", () => {
    mainWindow.webContents.send("window-state-changed", { isFullscreen: false });
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

// IPC handlers for window controls
ipcMain.handle("window-minimize", () => {
  mainWindow?.minimize();
});

ipcMain.handle("window-maximize", () => {
  if (mainWindow?.isMaximized()) {
    mainWindow.unmaximize();
  } else {
    mainWindow?.maximize();
  }
});

ipcMain.handle("window-close", () => {
  mainWindow?.close();
});

ipcMain.handle("window-fullscreen", () => {
  mainWindow?.setFullScreen(!mainWindow.isFullScreen());
});

ipcMain.handle("get-window-state", () => {
  return {
    isMaximized: mainWindow?.isMaximized() ?? false,
    isFullscreen: mainWindow?.isFullScreen() ?? false,
  };
});

// App lifecycle
app.whenReady().then(() => {
  // Set Content Security Policy
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        "Content-Security-Policy": [
          isDev
            ? "default-src 'self' 'unsafe-inline' 'unsafe-eval'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; connect-src 'self' ws://localhost:* http://localhost:* https://*.supabase.co wss://*.supabase.co; img-src 'self' data: blob: https://*.supabase.co; style-src 'self' 'unsafe-inline'; font-src 'self' data:;"
            : "default-src 'self'; script-src 'self'; connect-src 'self' https://*.supabase.co wss://*.supabase.co; img-src 'self' data: blob: https://*.supabase.co; style-src 'self' 'unsafe-inline'; font-src 'self' data:;",
        ],
      },
    });
  });

  // Set dock icon on macOS
  if (process.platform === "darwin") {
    const iconPath = isDev
      ? path.join(__dirname, "../public/icon.png")
      : path.join(__dirname, "../out/icon.png");
    app.dock.setIcon(iconPath);
  }

  createWindow();

  app.on("activate", () => {
    // On macOS, re-create window when dock icon is clicked
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  // On macOS, keep app running until explicitly quit
  if (process.platform !== "darwin") {
    app.quit();
  }
});
