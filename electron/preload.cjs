// Secure bridge: only these whitelisted calls are exposed to the web UI.
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("dekai", {
  launchApp: (name) => ipcRenderer.invoke("dekai:launchApp", String(name)),
  listApps: (q) => ipcRenderer.invoke("dekai:listApps", String(q ?? "")),
  openPath: (p) => ipcRenderer.invoke("dekai:openPath", String(p)),
  pickPath: (kind) => ipcRenderer.invoke("dekai:pickPath", kind === "folder" ? "folder" : "file"),
  openExternal: (url) => ipcRenderer.invoke("dekai:openExternal", String(url)),
  notify: (title, body) => ipcRenderer.invoke("dekai:notify", String(title), String(body)),
  setAlwaysOnTop: (on) => ipcRenderer.invoke("dekai:alwaysOnTop", !!on),
  setStartWithWindows: (on) => ipcRenderer.invoke("dekai:startup", !!on),
  toggleCompact: () => ipcRenderer.invoke("dekai:toggleCompact"),
  minimizeToTray: () => ipcRenderer.invoke("dekai:toTray"),
  moveFloating: (x, y) => ipcRenderer.invoke("dekai:moveFloating", Number(x), Number(y)),
  openCompact: () => ipcRenderer.invoke("dekai:openCompact"),
  closeCompact: () => ipcRenderer.invoke("dekai:closeCompact"),
  expandFull: () => ipcRenderer.invoke("dekai:expandFull"),
  setFloating: (on) => ipcRenderer.invoke("dekai:setFloating", !!on),
  claimAlarm: (id, due) => ipcRenderer.invoke("dekai:claimAlarm", String(id), Number(due)),
  scheduleWindowsAlarm: (alarm) => ipcRenderer.invoke("dekai:scheduleWindowsAlarm", alarm),
  cancelWindowsAlarm: (id) => ipcRenderer.invoke("dekai:cancelWindowsAlarm", String(id)),
  setWakeListening: (on) => ipcRenderer.invoke("dekai:setWakeListening", !!on),
  getWakeStatus: () => ipcRenderer.invoke("dekai:getWakeStatus"),
  setAssistantState: (state) => ipcRenderer.invoke("dekai:setAssistantState", String(state)),
  getAssistantState: () => ipcRenderer.invoke("dekai:getAssistantState"),
  onWakeStatus: (cb) => {
    const listener = (_e, status) => cb(status);
    ipcRenderer.on("dekai:wake-status", listener);
    return () => ipcRenderer.removeListener("dekai:wake-status", listener);
  },
  onWake: (cb) => {
    const listener = () => cb();
    ipcRenderer.on("dekai:wake", listener);
    return () => ipcRenderer.removeListener("dekai:wake", listener);
  },
  onAssistantState: (cb) => {
    const listener = (_e, state) => cb(state);
    ipcRenderer.on("dekai:assistant-state", listener);
    return () => ipcRenderer.removeListener("dekai:assistant-state", listener);
  },
  syncAlarms: async (list) => {
    try {
      const result = await ipcRenderer.invoke("dekai:syncAlarms", list);
      return result ?? { ok: true }; // compatibility with older main processes
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return { ok: false, unsupported: /no handler registered/i.test(message), error: message };
    }
  },
  onAlarmFired: (cb) => {
    const listener = (_e, alarm) => cb(alarm);
    ipcRenderer.on("dekai:alarm-fired", listener);
    return () => ipcRenderer.removeListener("dekai:alarm-fired", listener);
  },
});
