const { app, BrowserWindow, ipcMain, session, shell, dialog, utilityProcess } = require("electron");
const path = require("path");
const { spawn } = require("child_process");
const http = require("http");
const fs = require("fs");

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

// Debug logging - only log to file in production, console in dev
function log(message) {
  if (isDev) {
    console.log(message);
  } else {
    // Write to log file only in production (no console output)
    try {
      const logPath = path.join(app.getPath("userData"), "app.log");
      fs.appendFileSync(logPath, `${new Date().toISOString()} - ${message}\n`);
    } catch (e) {
      // Ignore logging errors
    }
  }
}

// Custom protocol for OAuth callback
const PROTOCOL = "casandra";

// Register protocol as default handler (for production)
if (!isDev) {
  app.setAsDefaultProtocolClient(PROTOCOL);
}

// For macOS development - manually set protocol
if (isDev && process.platform === "darwin") {
  app.setAsDefaultProtocolClient(PROTOCOL);
}

let mainWindow;
let serverProcess = null;
let SERVER_PORT = isDev ? 3000 : 45000; // Use port 3000 in dev, high port in production

// Find an available port
function findAvailablePort(startPort) {
  return new Promise((resolve, reject) => {
    const net = require("net");
    const server = net.createServer();

    server.listen(startPort, "127.0.0.1", () => {
      const port = server.address().port;
      server.close(() => resolve(port));
    });

    server.on("error", (err) => {
      if (err.code === "EADDRINUSE") {
        // Try next port
        findAvailablePort(startPort + 1).then(resolve).catch(reject);
      } else {
        reject(err);
      }
    });
  });
}

// Get the appropriate icon based on platform
function getIconPath() {
  const iconName = process.platform === "win32" ? "icon.ico" : "icon.png";
  if (isDev) {
    return path.join(__dirname, "../public", iconName);
  }
  return path.join(process.resourcesPath, iconName);
}

// Wait for server to be ready - use GET and check for actual content
function waitForServer(port, timeout = 30000) {
  return new Promise((resolve, reject) => {
    const startTime = Date.now();

    const checkServer = () => {
      const req = http.request({
        hostname: "localhost", // Use localhost to match server binding
        port: port,
        path: "/",
        method: "GET",
        timeout: 2000,
      }, (res) => {
        // Consume response data to free up memory
        res.on("data", () => {});
        res.on("end", () => {
          // Server responded
          resolve();
        });
      });

      req.on("error", () => {
        if (Date.now() - startTime > timeout) {
          reject(new Error("Server startup timeout"));
        } else {
          setTimeout(checkServer, 300);
        }
      });

      req.on("timeout", () => {
        req.destroy();
        if (Date.now() - startTime > timeout) {
          reject(new Error("Server startup timeout"));
        } else {
          setTimeout(checkServer, 300);
        }
      });

      req.end();
    };

    checkServer();
  });
}

// Start the Next.js standalone server
async function startServer() {
  if (isDev) {
    // In development, assume Next.js dev server is already running
    log("Development mode - skipping server start");
    return;
  }

  // Find an available port
  try {
    SERVER_PORT = await findAvailablePort(3000);
    log(`Found available port: ${SERVER_PORT}`);
  } catch (err) {
    log(`Failed to find available port: ${err.message}`);
    dialog.showErrorBox("Port Error", `Failed to find available port: ${err.message}`);
    throw err;
  }

  // Path to the standalone server
  const serverPath = path.join(process.resourcesPath, "standalone", "server.js");
  const serverCwd = path.join(process.resourcesPath, "standalone");

  log(`isDev: ${isDev}`);
  log(`app.isPackaged: ${app.isPackaged}`);
  log(`resourcesPath: ${process.resourcesPath}`);
  log(`serverPath: ${serverPath}`);
  log(`serverCwd: ${serverCwd}`);
  log(`serverPath exists: ${fs.existsSync(serverPath)}`);
  log(`serverCwd exists: ${fs.existsSync(serverCwd)}`);

  if (!fs.existsSync(serverPath)) {
    const errMsg = `Server file not found at: ${serverPath}`;
    log(errMsg);
    dialog.showErrorBox("Server Error", errMsg);
    throw new Error(errMsg);
  }

  // Set environment variables for the server
  const env = {
    ...process.env,
    NODE_ENV: "production",
    PORT: SERVER_PORT.toString(),
    HOSTNAME: "localhost",
  };

  log(`Spawning server process on port ${SERVER_PORT}...`);

  log(`Starting server with utilityProcess...`);

  // Use a helper script that utilityProcess can fork
  const helperPath = isDev
    ? path.join(__dirname, "server-helper.js")
    : path.join(__dirname, "server-helper.js"); // Same path in asar

  log(`Helper path: ${helperPath}`);

  // Use Electron's utilityProcess API to run Node.js code without Terminal
  try {
    serverProcess = utilityProcess.fork(helperPath, [], {
      env: {
        ...env,
        NODE_ENV: "production",
        PORT: SERVER_PORT.toString(),
        HOSTNAME: "localhost",
        SERVER_PATH: serverPath,
      },
      stdio: "pipe",
      serviceName: "nextjs-server",
    });

    serverProcess.on("spawn", () => {
      log("Server process spawned via utilityProcess");
    });

    // Consume output
    serverProcess.stdout?.on("data", (data) => {
      log(`Server: ${data}`);
    });
    serverProcess.stderr?.on("data", (data) => {
      log(`Server error: ${data}`);
    });
  } catch (err) {
    log(`utilityProcess.fork failed: ${err.message}, falling back to spawn`);

    // Fallback to spawn if utilityProcess fails
    const nodeExecutable = process.execPath;
    serverProcess = spawn(nodeExecutable, [serverPath], {
      env: { ...env, ELECTRON_RUN_AS_NODE: "1" },
      cwd: serverCwd,
      stdio: ["ignore", "pipe", "pipe"],
      detached: false,
      windowsHide: true,
    });

    serverProcess.stdout?.on("data", () => {});
    serverProcess.stderr?.on("data", () => {});
  }

  serverProcess.on("error", (err) => {
    log(`Failed to start server: ${err.message}`);
    dialog.showErrorBox("Server Error", `Failed to start server: ${err.message}`);
  });

  serverProcess.on("exit", (code) => {
    log(`Server exited with code ${code}`);
  });

  // Wait for server to be ready
  try {
    log("Waiting for server to be ready...");
    await waitForServer(SERVER_PORT);
    log("Server is ready!");
  } catch (err) {
    log(`Server failed to start: ${err.message}`);
    dialog.showErrorBox("Server Error", `Server failed to start: ${err.message}`);
    throw err;
  }
}

async function createWindow() {
  log("Creating window...");

  const preloadPath = path.join(__dirname, "preload.js");
  const loadingPath = path.join(__dirname, "loading.html");
  log(`Preload path: ${preloadPath}`);
  log(`Loading path: ${loadingPath}`);
  log(`Preload exists: ${fs.existsSync(preloadPath)}`);
  log(`Loading exists: ${fs.existsSync(loadingPath)}`);

  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    frame: false, // Frameless for custom titlebar
    transparent: false,
    titleBarStyle: "hidden", // Hide default titlebar but keep traffic lights on macOS
    trafficLightPosition: { x: 12, y: 10 }, // Position traffic lights
    backgroundColor: "#0a0a0a", // Dark background to match loading screen
    icon: getIconPath(),
    webPreferences: {
      preload: preloadPath,
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: true, // Keep enabled - backend handles CORS properly
    },
    show: false, // Don't show until ready
  });

  const loadUrl = `http://localhost:${SERVER_PORT}`;
  let loadAttempts = 0;
  const maxLoadAttempts = 5;
  let isLoadingScreen = true;

  // Load and show loading screen immediately
  if (fs.existsSync(loadingPath)) {
    await mainWindow.loadFile(loadingPath);
    mainWindow.show();
    log("Loading screen displayed");
  } else {
    log("Loading screen not found, showing window directly");
    mainWindow.show();
  }

  // Function to update loading screen status
  const updateLoadingStatus = (message, progress) => {
    if (isLoadingScreen && mainWindow) {
      mainWindow.webContents.executeJavaScript(`
        if (window.electronLoading) {
          window.electronLoading.setStatus("${message}");
          ${progress !== undefined ? `window.electronLoading.setProgress(${progress});` : ''}
        }
      `).catch(() => {});
    }
  };

  // Function to show error on loading screen
  const showLoadingError = (title, message) => {
    if (mainWindow) {
      mainWindow.webContents.executeJavaScript(`
        if (window.electronLoading) {
          window.electronLoading.showError("${title}", "${message}");
        }
      `).catch(() => {});
    }
  };

  // Function to load the main app
  const loadMainApp = async () => {
    log(`Loading URL: ${loadUrl}`);
    updateLoadingStatus("Connecting to server...", 70);
    
    try {
      isLoadingScreen = false;
      await mainWindow.loadURL(loadUrl);
      log("Main app loaded successfully");
    } catch (err) {
      log(`Failed to load URL: ${err.message}`);
      isLoadingScreen = true;
      
      if (loadAttempts < maxLoadAttempts) {
        loadAttempts++;
        log(`Retrying load attempt ${loadAttempts}...`);
        updateLoadingStatus(`Retrying... (${loadAttempts}/${maxLoadAttempts})`, 50);
        
        // Reload loading screen and retry
        if (fs.existsSync(loadingPath)) {
          await mainWindow.loadFile(loadingPath);
        }
        setTimeout(loadMainApp, 2000);
      } else {
        // Show error
        if (fs.existsSync(loadingPath)) {
          await mainWindow.loadFile(loadingPath);
        }
        showLoadingError(
          "Unable to Start",
          "The application couldn't connect to its server. Please try again or restart the app."
        );
      }
    }
  };

  // IPC handler for retry from loading screen (remove existing handler first to avoid duplicate)
  try {
    ipcMain.removeHandler("retry-load");
  } catch (e) {
    // Handler didn't exist, that's fine
  }
  ipcMain.handle("retry-load", async () => {
    log("Retry requested");
    loadAttempts = 0;
    isLoadingScreen = true;
    if (fs.existsSync(loadingPath)) {
      await mainWindow.loadFile(loadingPath);
    }
    updateLoadingStatus("Retrying...", 30);
    setTimeout(loadMainApp, 1000);
  });

  // Wait for server to be ready before loading main app
  if (!isDev) {
    updateLoadingStatus("Starting server...", 30);
    try {
      await waitForServer(SERVER_PORT, 60000); // Wait up to 60 seconds
      updateLoadingStatus("Server ready!", 90);
    } catch (err) {
      log(`Server wait failed: ${err.message}`);
      showLoadingError(
        "Server Error",
        "The application server failed to start. Please restart the app."
      );
      return;
    }
  }

  // Load the main app
  await loadMainApp();

  if (isDev) {
    // Open DevTools in development
    mainWindow.webContents.openDevTools({ mode: "detach" });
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

// Open external URL in default browser (for OAuth)
ipcMain.handle("open-external", async (event, url) => {
  await shell.openExternal(url);
});

// Handle OAuth callback from custom protocol
function handleAuthCallback(url) {
  if (!mainWindow) return;

  // Parse the URL to extract tokens from hash or query params
  // URL format: casandra://auth/callback#access_token=...&refresh_token=...
  // or casandra://auth/callback?access_token=...&refresh_token=...

  let tokenData = {};

  try {
    const urlObj = new URL(url);

    // Try hash fragment first (Supabase implicit flow)
    if (urlObj.hash) {
      const hashParams = new URLSearchParams(urlObj.hash.substring(1));
      tokenData = {
        access_token: hashParams.get("access_token"),
        refresh_token: hashParams.get("refresh_token"),
        expires_at: hashParams.get("expires_at"),
        error: hashParams.get("error"),
        error_description: hashParams.get("error_description"),
      };
    } else if (urlObj.search) {
      // Try query params
      const queryParams = new URLSearchParams(urlObj.search);
      tokenData = {
        access_token: queryParams.get("access_token"),
        refresh_token: queryParams.get("refresh_token"),
        expires_at: queryParams.get("expires_at"),
        error: queryParams.get("error"),
        error_description: queryParams.get("error_description"),
      };
    }
  } catch (e) {
    console.error("Failed to parse auth callback URL:", e);
    tokenData = { error: "Failed to parse callback URL" };
  }

  // Send the token data to the renderer
  mainWindow.webContents.send("auth-callback", tokenData);

  // Focus the window
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.focus();
}

// Handle protocol URL on macOS
app.on("open-url", (event, url) => {
  event.preventDefault();
  if (url.startsWith(`${PROTOCOL}://`)) {
    handleAuthCallback(url);
  }
});

// Handle protocol URL on Windows/Linux (single instance)
const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
  app.quit();
} else {
  app.on("second-instance", (event, commandLine) => {
    // Someone tried to run a second instance, we should focus our window.
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }

    // Windows/Linux: Protocol URL is in commandLine
    const url = commandLine.find((arg) => arg.startsWith(`${PROTOCOL}://`));
    if (url) {
      handleAuthCallback(url);
    }
  });
}

// App lifecycle
app.whenReady().then(async () => {
  log("App is ready");
  log(`__dirname: ${__dirname}`);
  log(`process.resourcesPath: ${process.resourcesPath}`);

  // Set Content Security Policy
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        "Content-Security-Policy": [
          isDev
            ? "default-src 'self' 'unsafe-inline' 'unsafe-eval'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; worker-src 'self' blob:; connect-src 'self' ws://localhost:* http://localhost:* https://*.supabase.co wss://*.supabase.co; img-src 'self' data: blob: https://*.supabase.co https://*.googleusercontent.com; style-src 'self' 'unsafe-inline'; font-src 'self' data:;"
            : "default-src 'self' 'unsafe-inline' 'unsafe-eval'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; worker-src 'self' blob:; connect-src 'self' http://localhost:* https://api.casandra.cloud https://*.supabase.co wss://*.supabase.co; img-src 'self' data: blob: https://*.supabase.co https://*.googleusercontent.com; style-src 'self' 'unsafe-inline'; font-src 'self' data:;",
        ],
      },
    });
  });

  // Set dock icon on macOS
  if (process.platform === "darwin") {
    const iconPath = isDev
      ? path.join(__dirname, "../public/icon.png")
      : path.join(process.resourcesPath, "icon.png");
    try {
      app.dock.setIcon(iconPath);
    } catch (e) {
      // Icon not found, skip
    }
  }

  // Start the server in production
  try {
    await startServer();
  } catch (err) {
    console.error("Failed to start server:", err);
    app.quit();
    return;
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
  // Kill the server process
  if (serverProcess) {
    serverProcess.kill();
    serverProcess = null;
  }

  // On macOS, keep app running until explicitly quit
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("before-quit", () => {
  // Ensure server is killed before quitting
  if (serverProcess) {
    serverProcess.kill();
    serverProcess = null;
  }
});
