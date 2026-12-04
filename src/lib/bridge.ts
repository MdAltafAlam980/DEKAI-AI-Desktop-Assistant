// Typed access to the secure Electron bridge exposed by electron/preload.cjs.
// In a regular browser the bridge is absent and desktop features are disabled (never simulated).
export type InstalledApp = { name: string; path: string };
export type AlarmRef = { id: string; text: string; due: number };
export type BridgeResult = { ok: boolean; unsupported?: boolean; error?: string };
export type AssistantState = "idle" | "listening" | "thinking" | "speaking" | "error";
export type WakeStatus = { state: "off" | "starting" | "armed" | "error"; error?: string };

export interface DekaiBridge {
  launchApp(nameOrPath: string): Promise<{ ok: boolean; error?: string }>;
  listApps(query?: string): Promise<InstalledApp[]>;
  openPath(path: string): Promise<{ ok: boolean; error?: string }>;
  pickPath(kind: "file" | "folder"): Promise<string | null>;
  openExternal(url: string): Promise<BridgeResult | void>;
  notify(title: string, body: string): Promise<BridgeResult | void>;
  setAlwaysOnTop(on: boolean): Promise<BridgeResult | void>;
  setStartWithWindows(on: boolean): Promise<BridgeResult | void>;
  toggleCompact(): Promise<BridgeResult | void>;
  minimizeToTray(): Promise<BridgeResult | void>;
  moveFloating(x: number, y: number): Promise<BridgeResult | void>;
  openCompact(): Promise<BridgeResult | void>;
  closeCompact(): Promise<BridgeResult | void>;
  expandFull(): Promise<BridgeResult | void>;
  setFloating(on: boolean): Promise<BridgeResult | void>;
  syncAlarms(list: AlarmRef[]): Promise<BridgeResult>;
  claimAlarm(id: string, due: number): Promise<BridgeResult>;
  scheduleWindowsAlarm(alarm: AlarmRef): Promise<BridgeResult>;
  cancelWindowsAlarm(id: string): Promise<BridgeResult>;
  setWakeListening(on: boolean): Promise<BridgeResult>;
  getWakeStatus(): Promise<WakeStatus>;
  setAssistantState(state: AssistantState): Promise<BridgeResult>;
  getAssistantState(): Promise<AssistantState>;
  onWakeStatus(cb: (status: WakeStatus) => void): () => void;
  onWake(cb: () => void): () => void;
  onAssistantState(cb: (state: AssistantState) => void): () => void;
  onAlarmFired(cb: (alarm: { id: string; text: string }) => void): () => void;
}

declare global {
  interface Window { dekai?: Partial<DekaiBridge> }
}

export const unsupportedBridgeMethod = (method: string): BridgeResult => ({
  ok: false, unsupported: true,
  error: `This desktop version does not support ${method}. Update the DEKAI desktop app.`,
});

const bridgeCache = new WeakMap<object, DekaiBridge>();

/** Hosted UI updates can precede desktop updates. Validate every native method,
 * keep supported methods working, and never simulate missing desktop features. */
export function getBridge(): DekaiBridge | null {
  if (typeof window === "undefined" || !window.dekai) return null;
  const raw = window.dekai;
  const cached = bridgeCache.get(raw);
  if (cached) return cached;
  const result = (name: string) => async () => unsupportedBridgeMethod(name);
  const fallback: DekaiBridge = {
    launchApp: result("launchApp"), listApps: async () => [],
    openPath: result("openPath"), pickPath: async () => null,
    openExternal: result("openExternal"), notify: result("notify"),
    setAlwaysOnTop: result("setAlwaysOnTop"), setStartWithWindows: result("setStartWithWindows"),
    toggleCompact: result("toggleCompact"), minimizeToTray: result("minimizeToTray"),
    moveFloating: result("moveFloating"), openCompact: result("openCompact"),
    closeCompact: result("closeCompact"), expandFull: result("expandFull"),
    setFloating: result("setFloating"), syncAlarms: result("syncAlarms"),
    onAlarmFired: () => () => {},
    claimAlarm: result("claimAlarm"), setWakeListening: result("setWakeListening"),
    scheduleWindowsAlarm: result("scheduleWindowsAlarm"), cancelWindowsAlarm: result("cancelWindowsAlarm"),
    getWakeStatus: async () => ({ state: "error", error: unsupportedBridgeMethod("local wake detection").error ?? "Local wake detection is unavailable." }),
    setAssistantState: result("setAssistantState"), getAssistantState: async () => "idle",
    onWakeStatus: () => () => {}, onWake: () => () => {}, onAssistantState: () => () => {},
  };
  const normalized = { ...fallback };
  for (const name of Object.keys(fallback) as (keyof DekaiBridge)[]) {
    const method = raw[name];
    if (typeof method !== "function" || name.startsWith("on")) continue;
    Object.assign(normalized, { [name]: async (...args: unknown[]) => {
      try {
        const value = await Reflect.apply(method, raw, args);
        // Older implementations successfully synced alarms but returned void.
        return name === "syncAlarms" && value == null ? { ok: true } : value;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (/no handler registered|not a function|unsupported/i.test(message)) {
          return Reflect.apply(fallback[name], fallback, args);
        }
        if (name === "listApps") return [];
        if (name === "pickPath") return null;
        if (name === "getWakeStatus") return { state: "error", error: message };
        if (name === "getAssistantState") return "idle";
        return { ok: false, error: message };
      }
    } });
  }
  for (const name of ["onAlarmFired", "onWakeStatus", "onWake", "onAssistantState"] as const) {
    Object.assign(normalized, { [name]: (cb: unknown) => {
      const method = raw[name];
      if (typeof method !== "function") return () => {};
      try { const off = Reflect.apply(method, raw, [cb]); return typeof off === "function" ? off : () => {}; } catch { return () => {}; }
    } });
  }
  bridgeCache.set(raw, normalized);
  return normalized;
}

export async function syncDesktopAlarms(list: AlarmRef[]): Promise<BridgeResult> {
  const bridge = getBridge();
  if (typeof bridge?.syncAlarms !== "function") return unsupportedBridgeMethod("syncAlarms");
  return bridge.syncAlarms(list);
}

export async function notify(title: string, body: string) {
  const b = getBridge();
  if (b) return b.notify(title, body);
  if (typeof Notification === "undefined") return;
  if (Notification.permission === "default") await Notification.requestPermission();
  if (Notification.permission === "granted") new Notification(title, { body });
}

export function webSearch(q: string) {
  const url = `https://www.google.com/search?q=${encodeURIComponent(q)}`;
  const b = getBridge();
  if (b) b.openExternal(url);
  else window.open(url, "_blank", "noopener");
}
