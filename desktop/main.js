// Təlimçi Kabineti — Windows desktop shell.
// Loads the live web version (GitHub Pages) in its own window. The web app itself is NOT copied here,
// so every change pushed to the site appears in the app immediately; this file only changes for shell updates.
const { app, BrowserWindow, shell, session, Menu, dialog } = require("electron");
const path = require("path");
const fs = require("fs");

const APP_URL = "https://muradahmadaliyev94.github.io/Trainer-s-Project/";
const APP_ORIGIN = new URL(APP_URL).origin;
const APP_PATH = new URL(APP_URL).pathname;
const PARTITION = "persist:telimci";           // keeps the Firebase login between launches
const OFFLINE_PAGE = path.join(__dirname, "offline.html");

// Only pages of our own site may load inside the window; everything else opens in the default browser.
const isAppUrl = (u) => { try { const x = new URL(u); return x.origin === APP_ORIGIN && x.pathname.startsWith(APP_PATH); } catch { return false; } };
const isOfflinePage = (u) => u.startsWith("file:") && decodeURIComponent(u).replace(/\\/g, "/").endsWith("/offline.html");
const openOutside = (u) => { try { const p = new URL(u).protocol; if (p === "https:" || p === "http:" || p === "mailto:") shell.openExternal(u); } catch {} };

// ---- remember window size / position ----
const stateFile = () => path.join(app.getPath("userData"), "window-state.json");
function loadState() { try { return JSON.parse(fs.readFileSync(stateFile(), "utf8")); } catch { return { width: 1366, height: 820 }; } }
function saveState(win) {
  try { const b = win.getNormalBounds(); fs.writeFileSync(stateFile(), JSON.stringify({ ...b, maximized: win.isMaximized() })); } catch {}
}

let win = null;

function createWindow() {
  const st = loadState();
  win = new BrowserWindow({
    width: st.width, height: st.height, x: st.x, y: st.y,
    minWidth: 960, minHeight: 600,
    show: false,
    backgroundColor: "#f5f5f7",
    title: "Təlimçi Kabineti",
    icon: path.join(__dirname, "build", "icon.png"),
    autoHideMenuBar: true,
    webPreferences: {
      partition: PARTITION,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      spellcheck: false,
      devTools: !app.isPackaged
    }
  });
  if (st.maximized) win.maximize();
  win.once("ready-to-show", () => win.show());
  win.on("close", () => saveState(win));

  const wc = win.webContents;

  // New windows (target=_blank, window.open): our own pages stay in-app, the rest go to the browser.
  wc.setWindowOpenHandler(({ url }) => {
    if (isAppUrl(url)) { wc.loadURL(url); } else { openOutside(url); }
    return { action: "deny" };
  });
  wc.on("will-navigate", (e, url) => {
    if (isAppUrl(url) || isOfflinePage(url)) return;
    e.preventDefault(); openOutside(url);
  });

  // No connection -> friendly offline page with retry.
  wc.on("did-fail-load", (_e, code, _desc, url, isMainFrame) => {
    if (!isMainFrame || code === -3 /* aborted */ || isOfflinePage(url || "")) return;
    wc.loadFile(OFFLINE_PAGE, { query: { u: APP_URL } });
  });

  // Keyboard: F5 / Ctrl+R reload, F11 fullscreen, Ctrl +/-/0 zoom (the default menu is removed).
  wc.on("before-input-event", (e, i) => {
    if (i.type !== "keyDown") return;
    const k = i.key.toLowerCase();
    if (k === "f5" || (i.control && k === "r")) { e.preventDefault(); wc.getURL().startsWith("file:") ? wc.loadURL(APP_URL) : wc.reload(); }
    else if (k === "f11") { e.preventDefault(); win.setFullScreen(!win.isFullScreen()); }
    else if (i.control && (k === "=" || k === "+")) { e.preventDefault(); wc.setZoomLevel(Math.min(wc.getZoomLevel() + 0.5, 3)); }
    else if (i.control && k === "-") { e.preventDefault(); wc.setZoomLevel(Math.max(wc.getZoomLevel() - 0.5, -3)); }
    else if (i.control && k === "0") { e.preventDefault(); wc.setZoomLevel(0); }
  });

  wc.loadURL(APP_URL);
}

// Permissions: only what the dashboard uses (notifications, clipboard, fullscreen).
function setupSession() {
  const ses = session.fromPartition(PARTITION);
  const allowed = new Set(["notifications", "clipboard-sanitized-write", "fullscreen"]);
  ses.setPermissionRequestHandler((wc, perm, cb, details) => cb(allowed.has(perm) && isAppUrl(details.requestingUrl || wc.getURL())));
  ses.setPermissionCheckHandler((_wc, perm, origin) => allowed.has(perm) && origin === APP_ORIGIN);
}

// Installed builds check GitHub Releases for a newer shell version and install it on next quit.
function setupUpdates() {
  if (!app.isPackaged) return;
  try {
    const { autoUpdater } = require("electron-updater");
    autoUpdater.on("update-downloaded", async () => {
      const r = await dialog.showMessageBox(win, {
        type: "info", buttons: ["İndi yenidən başlat", "Sonra"], defaultId: 0, cancelId: 1,
        title: "Yeniləmə hazırdır", message: "Təlimçi Kabinetinin yeni versiyası yükləndi.",
        detail: "Tətbiqi indi yenidən başlatmaq istəyirsiniz? Əks halda yeniləmə tətbiq bağlananda quraşdırılacaq."
      });
      if (r.response === 0) autoUpdater.quitAndInstall();
    });
    autoUpdater.on("error", () => {});   // no internet / no release yet: stay silent
    autoUpdater.checkForUpdates().catch(() => {});
  } catch {}
}

// Single instance: a second launch focuses the open window.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.setAppUserModelId("az.trainers.kabineti");   // Windows notifications + taskbar grouping
  Menu.setApplicationMenu(null);
  app.whenReady().then(() => { setupSession(); createWindow(); setupUpdates(); });
  app.on("window-all-closed", () => app.quit());
}

// Hardening: block any webview tags and unexpected navigation from any webContents.
app.on("web-contents-created", (_e, contents) => {
  contents.on("will-attach-webview", (e) => e.preventDefault());
});
