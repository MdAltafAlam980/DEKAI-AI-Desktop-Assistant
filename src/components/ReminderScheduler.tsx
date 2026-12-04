import { useEffect } from "react";
import { toast } from "sonner";
import { getBridge, notify, syncDesktopAlarms } from "@/lib/bridge";
import { playAlarmSound } from "@/lib/alarm-sound";
import { getState, nextOccurrence, pushNotice, setState, useStore } from "@/lib/store";

function speakReminder(text: string) {
  const s = getState().settings;
  if (!s.speakReminders || !s.voiceEnabled || !window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(`Reminder: ${text}`);
  const v = window.speechSynthesis.getVoices().find((x) => x.name === s.voiceName);
  if (v) u.voice = v;
  u.rate = s.rate;
  u.pitch = s.pitch;
  window.speechSynthesis.speak(u);
}

function fire(id: string, text: string, nativeNotification = false) {
  if (getState().settings.notifySound) playAlarmSound();
  speakReminder(text);
  if (!nativeNotification) void notify("DEKAI reminder", text);
  pushNotice("Reminder", text);
  toast(`Reminder: ${text}`, {
    duration: 60000,
    action: {
      label: "Snooze 10m",
      onClick: () => setState((s) => ({ reminders: s.reminders.map((r) => (r.id === id ? { ...r, due: Date.now() + 600000, done: false } : r)) })),
    },
    cancel: {
      label: "Done",
      onClick: () => setState((s) => ({ reminders: s.reminders.map((r) => (r.id === id ? { ...r, done: true } : r)) })),
    },
  });
}

/** Mark a fired reminder done, or advance recurring ones to their next occurrence. */
function settle(id: string) {
  setState((s) => ({
    reminders: s.reminders.map((r) => {
      if (r.id !== id) return r;
      const next = nextOccurrence(r);
      return next ? { ...r, due: next } : { ...r, done: true };
    }),
  }));
}

/** Checks due reminders every few seconds and fires notifications, sound and speech. */
export function ReminderScheduler() {
  const reminders = useStore((s) => s.reminders);
  const events = useStore((s) => s.events);

  // Mirror active reminders into the Electron main process so alarms still fire
  // when every window is hidden (the app keeps running in the tray).
  useEffect(() => {
    void syncDesktopAlarms([
      ...reminders.filter((r) => !r.done && !r.windowsScheduled).map((r) => ({ id: r.id, text: r.text, due: r.due })),
      ...events.filter((e) => e.notify).map((e) => ({ id: `event-${e.id}`, text: e.title, due: e.start })),
    ]);
  }, [reminders, events]);

  useEffect(() => {
    let cancelled = false;
    const pending = new Set<string>();
    const deliver = async (id: string, text: string, due: number, nativeNotification = false, event = false) => {
      const key = `${id}:${due}`;
      if (pending.has(key)) return;
      pending.add(key);
      const bridge = getBridge();
      const claimed = await bridge?.claimAlarm(id, due);
      if (cancelled) return;
      // New desktop versions arbitrate across all three windows. Browser/older
      // versions use a local delivery ledger as a fallback.
      if (claimed && !claimed.ok && !claimed.unsupported) return;
      const ledger = `dekai:delivered:${key}`;
      if ((!bridge || claimed?.unsupported) && localStorage.getItem(ledger)) return;
      localStorage.setItem(ledger, "1");
      if (event) {
        setState((s) => ({ events: s.events.map((e) => `event-${e.id}` === id ? { ...e, notify: false } : e) }));
      } else settle(id);
      fire(id, text, nativeNotification);
    };
    const tick = () => {
      const now = Date.now();
      const due = getState().reminders.filter((r) => !r.done && r.due <= now);
      due.forEach((r) => { void deliver(r.id, r.text, r.due, !!getBridge()); });
      getState().events.filter((e) => e.notify && e.start <= now).forEach((e) => { void deliver(`event-${e.id}`, e.title, e.start, !!getBridge(), true); });
    };
    tick(); // catches reminders missed while the app was closed
    const id = setInterval(tick, 5000);
    // Alarms fired by the Electron main process while this window was hidden.
    const bridge = getBridge();
    const off = typeof bridge?.onAlarmFired === "function" ? bridge.onAlarmFired((a) => {
      const event = getState().events.find((e) => `event-${e.id}` === a.id);
      if (event?.notify) { void deliver(a.id, a.text, event.start, true, true); return; }
      const r = getState().reminders.find((x) => x.id === a.id);
      if (!r || r.done || r.due > Date.now() + 30000) return; // already handled or rescheduled
      void deliver(r.id, r.text, r.due, true);
    }) : undefined;
    return () => { cancelled = true; clearInterval(id); off?.(); };
  }, []);
  return null;
}
