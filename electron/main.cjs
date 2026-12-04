// DEKAI desktop shell for Windows: floating icon, compact assistant, full window,
// tray, Ctrl+Space, always-on-top, notifications, alarms and app launching.
// The UI and AI backend are served from the hosted DEKAI app (API keys never ship in the desktop build).
const {
  app,
  BrowserWindow,
  Tray,
  Menu,
  globalShortcut,
  ipcMain,
  Notification,
  shell,
  dialog,
  nativeImage,
  screen,
} = require("electron");
const path = require("path");
const fs = require("fs");
const os = require("os");
const { spawn } = require("child_process");
const { visiblePosition } = require("./window-position.cjs");
const { createWakeManager } = require("./wake-manager.cjs");
const { windowsAlarm } = require("./windows-alarm.cjs");

const APP_URL = process.env.DEKAI_URL || "http://localhost:8080";
const ALLOWED_ORIGIN = new URL(APP_URL).origin;

let win,
  floatWin,
  compactWin,
  tray,
  quitting = false;
let assistantState = "idle";
const broadcast = (channel, value) => {
  for (const w of [win, compactWin, floatWin])
    if (w && !w.isDestroyed()) w.webContents.send(channel, value);
};
const wakeManager = createWakeManager(
  (status) => broadcast("dekai:wake-status", status),
  () => {
    openCompact();
    const send = () => compactWin?.webContents.send("dekai:wake");
    if (compactWin?.webContents.isLoading())
      compactWin.webContents.once("did-finish-load", () => setTimeout(send, 500));
    else send();
  },
);

// ---- Persisted window state (floating position, compact position, visibility) ----
const stateFile = () => path.join(app.getPath("userData"), "dekai-window-state.json");
let uiState = { floating: true, floatPos: null, compactPos: null };
try {
  uiState = { ...uiState, ...JSON.parse(fs.readFileSync(stateFile(), "utf8")) };
} catch {
  /* first run */
}
const saveState = () => {
  try {
    fs.writeFileSync(stateFile(), JSON.stringify(uiState));
  } catch {
    /* ignore */
  }
};

// Built-in Windows commands (whitelisted, no shell).
const KNOWN = {
  notepad: ["notepad.exe"],
  calculator: ["calc.exe"],
  calc: ["calc.exe"],
  paint: ["mspaint.exe"],
  "file explorer": ["explorer.exe"],
  explorer: ["explorer.exe"],
  "task manager": ["taskmgr.exe"],
  cmd: ["cmd.exe"],
  "command prompt": ["cmd.exe"],
  powershell: ["powershell.exe"],
  settings: ["explorer.exe", "ms-settings:"],
  chrome: ["chrome"],
  "google chrome": ["chrome"],
  "vs code": ["code"],
  vscode: ["code"],
  "visual studio code": ["code"],
  edge: ["msedge"],
};

function startMenuDirs() {
  return [
    path.join(
      process.env.ProgramData || "C:\\ProgramData",
      "Microsoft\\Windows\\Start Menu\\Programs",
    ),
    path.join(
      process.env.APPDATA || path.join(os.homedir(), "AppData\\Roaming"),
      "Microsoft\\Windows\\Start Menu\\Programs",
    ),
  ];
}
let appCache = null;
function scanApps() {
  if (appCache) return appCache;
  const out = [];
  const walk = (dir, depth) => {
    if (depth > 4) return;
    let entries = [];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p, depth + 1);
      else if (/\.(lnk|url|exe)$/i.test(e.name) && !/uninstall/i.test(e.name))
        out.push({ name: e.name.replace(/\.(lnk|url|exe)$/i, ""), path: p });
    }
  };
  startMenuDirs().forEach((d) => walk(d, 0));
  const seen = new Set();
  appCache = out
    .filter((a) => (seen.has(a.name.toLowerCase()) ? false : seen.add(a.name.toLowerCase())))
    .sort((a, b) => a.name.localeCompare(b.name));
  return appCache;
}

async function launchApp(name) {
  if (typeof name !== "string" || !name.trim() || name.length > 1024)
    return { ok: false, error: "Invalid app name" };
  const key = name.trim().toLowerCase();
  if (fs.existsSync(name)) {
    const err = await shell.openPath(name);
    return err ? { ok: false, error: err } : { ok: true };
  }
  const match =
    scanApps().find((a) => a.name.toLowerCase() === key) ||
    scanApps().find((a) => a.name.toLowerCase().includes(key));
  if (match) {
    const err = await shell.openPath(match.path);
    return err ? { ok: false, error: err } : { ok: true };
  }
  const known = KNOWN[key];
  if (known && process.platform === "win32") {
    // "start" resolves App Paths (chrome, code, msedge) without passing user text to a shell.
    const [cmd, ...args] = known;
    const child = cmd.endsWith(".exe")
      ? spawn(cmd, args, { detached: true, stdio: "ignore" })
      : spawn("cmd.exe", ["/c", "start", "", cmd, ...args], {
          detached: true,
          stdio: "ignore",
          windowsHide: true,
        });
    return new Promise((resolve) => {
      child.once("error", () => resolve({ ok: false, error: `Could not launch ${name}` }));
      child.once("spawn", () => {
        child.unref();
        resolve({ ok: true });
      });
    });
  }
  return { ok: false, error: `"${name}" isn't installed or wasn't found` };
}

const PRELOAD = path.join(__dirname, "preload.cjs");
const webPrefs = {
  preload: PRELOAD,
  contextIsolation: true,
  nodeIntegration: false,
  sandbox: true,
};
// SSR currently emits inline hydration scripts; eval and external scripts are not allowed.
const CONTENT_SECURITY_POLICY =
  "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self' https://*.supabase.co; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";

function installContentSecurityPolicy(session) {
  session.webRequest.onHeadersReceived((details, callback) => {
    if (details.resourceType !== "mainFrame" || new URL(details.url).origin !== ALLOWED_ORIGIN) {
      callback({ responseHeaders: details.responseHeaders });
      return;
    }
    const headers = { ...details.responseHeaders };
    for (const key of Object.keys(headers))
      if (key.toLowerCase() === "content-security-policy") delete headers[key];
    headers["Content-Security-Policy"] = [CONTENT_SECURITY_POLICY];
    callback({ responseHeaders: headers });
  });
}

function attachGuards(w) {
  const safeExternal = (url) => {
    if (/^https?:\/\//i.test(url)) void shell.openExternal(url);
  };
  w.webContents.setWindowOpenHandler(({ url }) => {
    safeExternal(url);
    return { action: "deny" };
  });
  w.webContents.on("will-navigate", (e, url) => {
    if (new URL(url).origin !== ALLOWED_ORIGIN) {
      e.preventDefault();
      safeExternal(url);
    }
  });
}

function createWindow() {
  win = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 380,
    minHeight: 520,
    backgroundColor: "#141626",
    title: "DEKAI",
    autoHideMenuBar: true,
    webPreferences: webPrefs,
  });
  installContentSecurityPolicy(win.webContents.session);
  // Chromium requests real OS microphone access; never grant camera or other permissions.
  const trustedMedia = (contents, origin, mediaTypes = []) =>
    [win?.webContents, compactWin?.webContents].includes(contents) &&
    origin === ALLOWED_ORIGIN &&
    mediaTypes.length > 0 &&
    mediaTypes.every((type) => type === "audio");
  win.webContents.session.setPermissionRequestHandler((contents, permission, callback, details) => {
    let origin = "";
    try {
      origin = new URL(details.requestingUrl).origin;
    } catch {}
    callback(permission === "media" && trustedMedia(contents, origin, details.mediaTypes));
  });
  win.webContents.session.setPermissionCheckHandler(
    (contents, permission, origin, details) =>
      permission === "media" &&
      trustedMedia(contents, origin, details.mediaType ? [details.mediaType] : []),
  );
  win.loadURL(APP_URL);
  attachGuards(win);
  win.on("close", (e) => {
    if (!quitting) {
      e.preventDefault();
      win.hide();
    }
  });
}

// Small always-on-top floating orb. Dragged via dekai:moveFloating; click opens the compact assistant.
function createFloating() {
  if (floatWin) return;
  floatWin = new BrowserWindow({
    width: 88,
    height: 88,
    frame: false,
    transparent: true,
    resizable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    hasShadow: false,
    maximizable: false,
    fullscreenable: false,
    webPreferences: webPrefs,
  });
  floatWin.setAlwaysOnTop(true, "screen-saver");
  floatWin.setPosition(...visiblePosition(uiState.floatPos, 88, 88, screen.getAllDisplays()));
  floatWin.loadURL(APP_URL + "/floating");
  attachGuards(floatWin);
  floatWin.on("moved", () => {
    if (floatWin) {
      uiState.floatPos = floatWin.getPosition();
      saveState();
    }
  });
  floatWin.on("closed", () => {
    floatWin = null;
  });
}

function createCompact() {
  if (compactWin) return;
  compactWin = new BrowserWindow({
    width: 420,
    height: 640,
    minWidth: 340,
    minHeight: 480,
    frame: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    backgroundColor: "#141626",
    title: "DEKAI",
    webPreferences: webPrefs,
  });
  compactWin.setAlwaysOnTop(true, "floating");
  const beside = floatWin
    ? [floatWin.getPosition()[0] - 430, floatWin.getPosition()[1] - 552]
    : uiState.compactPos;
  compactWin.setPosition(
    ...visiblePosition(uiState.compactPos || beside, 420, 640, screen.getAllDisplays()),
  );
  compactWin.loadURL(APP_URL + "/compact");
  attachGuards(compactWin);
  compactWin.on("moved", () => {
    if (compactWin) {
      uiState.compactPos = compactWin.getPosition();
      saveState();
    }
  });
  compactWin.on("close", (e) => {
    if (!quitting) {
      e.preventDefault();
      compactWin.hide();
    }
  });
  compactWin.on("closed", () => {
    compactWin = null;
  });
}

function openCompact() {
  if (!compactWin) createCompact();
  else {
    compactWin.show();
    compactWin.focus();
  }
}
function toggleCompact() {
  if (compactWin?.isVisible()) compactWin.hide();
  else openCompact();
}
function setFloating(on) {
  uiState.floating = on;
  saveState();
  if (on) {
    if (floatWin) floatWin.show();
    else createFloating();
  } else floatWin?.close();
}

// ---- Main-process alarms: fire even when every window is hidden (app stays in tray). ----
const alarmTimers = new Map();
let savedAlarms = [];
const alarmFile = () => path.join(app.getPath("userData"), "dekai-alarms.json");
const persistAlarms = () => {
  try {
    fs.writeFileSync(alarmFile(), JSON.stringify(savedAlarms));
  } catch {}
};
const validAlarms = (list) =>
  Array.isArray(list) &&
  list.length <= 500 &&
  list.every(
    (a) =>
      a &&
      typeof a.id === "string" &&
      a.id.length <= 128 &&
      typeof a.text === "string" &&
      a.text.length <= 2000 &&
      Number.isFinite(a.due),
  );
const deliveries = new Map();
const windowsAlarmFile = () => path.join(app.getPath("userData"), "dekai-windows-alarms.json");
const readWindowsAlarms = () => {
  try {
    const list = JSON.parse(fs.readFileSync(windowsAlarmFile(), "utf8"));
    return validAlarms(list) ? list : [];
  } catch {
    return [];
  }
};
const deliverScheduledAlarm = (argv) => {
  const arg = argv.find((value) => value.startsWith("--scheduled-alarm="));
  const id = arg?.split("=")[1];
  if (!id) return;
  const list = readWindowsAlarms(),
    alarm = list.find((a) => a.id === id);
  if (!alarm || alarm.due > Date.now() + 1000) return;
  new Notification({ title: "DEKAI Windows alarm", body: alarm.text }).show();
  broadcast("dekai:alarm-fired", alarm);
  fs.writeFileSync(windowsAlarmFile(), JSON.stringify(list.filter((a) => a.id !== id)));
  void windowsAlarm(id, alarm.due, true);
};
const claimAlarm = (id, due) => {
  const key = `${id}:${due}`;
  if (deliveries.has(key)) return false;
  deliveries.set(key, Date.now());
  if (deliveries.size > 1000) deliveries.delete(deliveries.keys().next().value);
  return true;
};
function syncAlarms(list) {
  savedAlarms = list;
  persistAlarms();
  const current = new Map(list.map((a) => [a.id, a.due]));
  for (const [id, entry] of alarmTimers)
    if (current.get(id) !== entry.due) {
      clearTimeout(entry.timer);
      alarmTimers.delete(id);
    }
  for (const a of list) {
    if (alarmTimers.has(a.id)) continue;
    const schedule = () => {
      const delay = Math.max(0, Math.min(a.due - Date.now(), 2147483647));
      alarmTimers.set(a.id, {
        due: a.due,
        timer: setTimeout(() => {
          if (a.due > Date.now()) {
            schedule();
            return;
          }
          alarmTimers.delete(a.id);
          savedAlarms = savedAlarms.filter((x) => x.id !== a.id);
          persistAlarms();
          new Notification({ title: "DEKAI reminder", body: a.text }).show();
          broadcast("dekai:alarm-fired", { id: a.id, text: a.text, due: a.due });
        }, delay),
      });
    };
    schedule();
  }
}

function createTray() {
  const icon = path.join(__dirname, "icon.png");
  tray = new Tray(fs.existsSync(icon) ? icon : nativeImage.createEmpty());
  tray.setToolTip("DEKAI – AI Desktop Assistant");
  const menu = () =>
    Menu.buildFromTemplate([
      {
        label: "Open DEKAI",
        click: () => {
          win.show();
          win.focus();
        },
      },
      { label: "Compact assistant  (Ctrl+Space)", click: openCompact },
      {
        label: "Floating icon",
        type: "checkbox",
        checked: uiState.floating,
        click: (item) => setFloating(item.checked),
      },
      { type: "separator" },
      {
        label: "New conversation",
        click: () => {
          win.show();
          win.loadURL(APP_URL + "/chat");
        },
      },
      { type: "separator" },
      {
        label: "Quit",
        click: () => {
          quitting = true;
          app.quit();
        },
      },
    ]);
  tray.setContextMenu(menu());
  tray.on("click", () => {
    if (win.isVisible() && win.isFocused()) win.hide();
    else {
      win.show();
      win.focus();
    }
  });
}

// Only the DEKAI origin may use the bridge.
const guard =
  (fn) =>
  (e, ...args) => {
    if (
      !e.senderFrame ||
      new URL(e.senderFrame.url).origin !== ALLOWED_ORIGIN ||
      (e.sender?.mainFrame && e.senderFrame !== e.sender.mainFrame)
    )
      throw new Error("Blocked");
    return fn(...args);
  };

ipcMain.handle(
  "dekai:launchApp",
  guard((n) => launchApp(n)),
);
ipcMain.handle(
  "dekai:listApps",
  guard((q) => {
    const k = q.toLowerCase();
    return scanApps()
      .filter((a) => a.name.toLowerCase().includes(k))
      .slice(0, 200);
  }),
);
ipcMain.handle(
  "dekai:openPath",
  guard(async (p) => {
    if (typeof p !== "string" || !path.isAbsolute(p) || p.includes("\0") || !fs.existsSync(p))
      return { ok: false, error: "Choose an existing absolute file or folder path" };
    const err = await shell.openPath(p);
    return err ? { ok: false, error: err } : { ok: true };
  }),
);
ipcMain.handle(
  "dekai:pickPath",
  guard(async (kind) => {
    const r = await dialog.showOpenDialog(win, {
      properties: [kind === "folder" ? "openDirectory" : "openFile"],
    });
    return r.canceled ? null : r.filePaths[0];
  }),
);
ipcMain.handle(
  "dekai:openExternal",
  guard((url) => {
    if (/^https?:\/\//.test(url)) return shell.openExternal(url);
  }),
);
ipcMain.handle(
  "dekai:notify",
  guard((title, body) => {
    new Notification({ title, body }).show();
  }),
);
ipcMain.handle(
  "dekai:alwaysOnTop",
  guard((on) => win.setAlwaysOnTop(on, "floating")),
);
ipcMain.handle(
  "dekai:startup",
  guard((on) => app.setLoginItemSettings({ openAtLogin: on, args: ["--hidden"] })),
);
ipcMain.handle(
  "dekai:toTray",
  guard(() => win.hide()),
);
ipcMain.handle(
  "dekai:toggleCompact",
  guard(() => toggleCompact()),
);
ipcMain.handle(
  "dekai:moveFloating",
  guard((x, y) => {
    if (!floatWin || !Number.isFinite(x) || !Number.isFinite(y)) return { ok: false };
    const position = visiblePosition([x, y], 88, 88, screen.getAllDisplays());
    floatWin.setPosition(...position);
    uiState.floatPos = position;
    saveState();
    return { ok: true };
  }),
);
ipcMain.handle(
  "dekai:openCompact",
  guard(() => openCompact()),
);
ipcMain.handle(
  "dekai:closeCompact",
  guard(() => compactWin?.hide()),
);
ipcMain.handle(
  "dekai:expandFull",
  guard(() => {
    win.show();
    win.focus();
    win.loadURL(APP_URL + "/chat");
  }),
);
ipcMain.handle(
  "dekai:setFloating",
  guard((on) => setFloating(!!on)),
);
ipcMain.handle(
  "dekai:syncAlarms",
  guard((list) => {
    if (!validAlarms(list)) {
      return { ok: false, error: "Invalid alarm list" };
    }
    syncAlarms(list.slice(0, 500));
    return { ok: true };
  }),
);
ipcMain.handle(
  "dekai:claimAlarm",
  guard((id, due) => ({
    ok: typeof id === "string" && Number.isFinite(due) && claimAlarm(id, due),
  })),
);
ipcMain.handle(
  "dekai:setWakeListening",
  guard((on) => wakeManager.configure(on === true)),
);
ipcMain.handle(
  "dekai:getWakeStatus",
  guard(() => wakeManager.status()),
);
ipcMain.handle(
  "dekai:setAssistantState",
  guard((state) => {
    if (!["idle", "listening", "thinking", "speaking", "error"].includes(state))
      return { ok: false };
    assistantState = state;
    wakeManager.pause(state !== "idle");
    broadcast("dekai:assistant-state", state);
    return { ok: true };
  }),
);
ipcMain.handle(
  "dekai:getAssistantState",
  guard(() => assistantState),
);
ipcMain.handle(
  "dekai:scheduleWindowsAlarm",
  guard(async (alarm) => {
    if (!validAlarms([alarm])) return { ok: false, error: "Invalid scheduled alarm" };
    const result = await windowsAlarm(alarm.id, alarm.due);
    if (result.ok) {
      const list = readWindowsAlarms().filter((a) => a.id !== alarm.id);
      fs.writeFileSync(windowsAlarmFile(), JSON.stringify([...list, alarm]));
    }
    return result;
  }),
);
ipcMain.handle(
  "dekai:cancelWindowsAlarm",
  guard(async (id) => {
    const result = await windowsAlarm(id, 0, true);
    if (result.ok)
      fs.writeFileSync(
        windowsAlarmFile(),
        JSON.stringify(readWindowsAlarms().filter((a) => a.id !== id)),
      );
    return result;
  }),
);

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance", (_event, argv) => {
    if (argv.some((a) => a.startsWith("--scheduled-alarm="))) deliverScheduledAlarm(argv);
    else {
      win?.show();
      win?.focus();
    }
  });
  app.whenReady().then(() => {
    app.setAppUserModelId("com.dekai.assistant");
    createWindow();
    if (uiState.floating) createFloating();
    createTray();
    deliverScheduledAlarm(process.argv);
    try {
      const alarms = JSON.parse(fs.readFileSync(alarmFile(), "utf8"));
      if (validAlarms(alarms)) syncAlarms(alarms);
    } catch {}
    const reposition = () => {
      if (floatWin)
        floatWin.setPosition(
          ...visiblePosition(floatWin.getPosition(), 88, 88, screen.getAllDisplays()),
        );
      if (compactWin) {
        const [width, height] = compactWin.getSize();
        compactWin.setPosition(
          ...visiblePosition(compactWin.getPosition(), width, height, screen.getAllDisplays()),
        );
      }
    };
    screen.on("display-removed", reposition);
    screen.on("display-metrics-changed", reposition);
    if (process.argv.includes("--hidden")) win.hide();
    globalShortcut.register("Control+Space", toggleCompact);
  });
  app.on("before-quit", () => {
    quitting = true;
    wakeManager.stop();
  });
  app.on("will-quit", () => globalShortcut.unregisterAll());
}
