import { useSyncExternalStore } from "react";
import type { UIMessage } from "ai";
import { advanceOccurrence, type TimeFormat } from "./clock";

export type Recurrence = "none" | "daily" | "weekly";
export type Reminder = { id: string; text: string; due: number; recurrence: Recurrence; done: boolean; windowsScheduled?: boolean };
export type Task = { id: string; text: string; done: boolean; createdAt: number };
export type Notice = { id: string; title: string; body: string; at: number; read: boolean };
export type CalEvent = { id: string; title: string; start: number; end: number | null; notes: string; notify?: boolean };
export type Thread = { id: string; title: string; updatedAt: number; messages: UIMessage[] };
export type Settings = {
  name: string;
  voiceEnabled: boolean;
  voiceName: string;
  rate: number;
  pitch: number;
  alwaysOnTop: boolean;
  startWithWindows: boolean;
  handsFree: boolean;
  micId: string;
  notifySound: boolean;
  speakReminders: boolean;
  floatingIcon: boolean;
  timeFormat: TimeFormat;
};

type State = { reminders: Reminder[]; tasks: Task[]; notices: Notice[]; threads: Thread[]; events: CalEvent[]; settings: Settings };

const KEY = "dekai:v1";
const defaults: State = {
  reminders: [], tasks: [], notices: [], threads: [], events: [],
  settings: {
    name: "", voiceEnabled: true, voiceName: "", rate: 1, pitch: 1,
    alwaysOnTop: false, startWithWindows: false,
    handsFree: false, micId: "", notifySound: true, speakReminders: true, floatingIcon: true, timeFormat: "system",
  },
};

let state: State = defaults;
let loaded = false;
const listeners = new Set<() => void>();

function apply(raw: string) {
  const p = JSON.parse(raw);
  state = { ...defaults, ...p, settings: { ...defaults.settings, ...p.settings } };
}

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) apply(raw);
  } catch { /* ignore corrupt storage */ }
  // Keep floating, compact and full windows in sync: they share one localStorage origin.
  window.addEventListener("storage", (e) => {
    if (e.key !== KEY || !e.newValue) return;
    try { apply(e.newValue); listeners.forEach((l) => l()); } catch { /* ignore */ }
  });
}

export function getState() { load(); return state; }
export function setState(fn: (s: State) => Partial<State>) {
  load();
  state = { ...state, ...fn(state) };
  localStorage.setItem(KEY, JSON.stringify(state));
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => { listeners.add(l); return () => listeners.delete(l); };

export function useStore<T>(sel: (s: State) => T): T {
  return useSyncExternalStore(subscribe, () => sel(getState()), () => sel(defaults));
}

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

export function pushNotice(title: string, body: string) {
  setState((s) => ({ notices: [{ id: uid(), title, body, at: Date.now(), read: false }, ...s.notices].slice(0, 200) }));
}

export function nextOccurrence(r: Reminder): number | null {
  return advanceOccurrence(r.due, r.recurrence);
}
