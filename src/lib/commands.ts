import { getBridge, webSearch } from "./bridge";
import { parseEvent } from "./parse-event";
import { parseReminder } from "./parse-reminder";
import { getState, setState, uid } from "./store";
import { formatLocalDateTime, formatLocalTime } from "./clock";

const fmtTime = (ms: number) => formatLocalDateTime(ms, getState().settings.timeFormat);

/** Handles local assistant commands. Returns a reply, or null to send the text to the AI. */
export async function runCommand(text: string): Promise<string | null> {
  const t = text.trim();
  let m: RegExpMatchArray | null;

  // Local date and time from the system clock.
  if (/^(?:what(?:'s| is)?(?: the)?\s+)?(?:current\s+)?(time|date|day)(?:\s+is\s+it(?:\s+today)?)?\s*\??$/i.test(t)
    || /^what day is (it|today)\??$/i.test(t)) {
    const now = new Date();
    return `It's ${formatLocalTime(now, getState().settings.timeFormat)} on ${now.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric", year: "numeric" })}.`;
  }

  if ((m = t.match(/^(?:open|launch|start|run)\s+(.+)$/i))) {
    const target = m[1]!.replace(/[.!]$/, "");
    const b = getBridge();
    if (!b) return `Opening "${target}" needs the DEKAI desktop app — app control isn't available in the browser.`;
    const r = /^[a-z]:\\|^\\\\|^~?\//i.test(target) ? await b.openPath(target) : await b.launchApp(target);
    return r.ok ? `Opening ${target}.` : `I couldn't open ${target}: ${r.error ?? "not found"}.`;
  }

  if ((m = t.match(/^(?:search(?: the web)?(?: for)?|google|look up)\s+(.+)$/i))) {
    webSearch(m[1]!);
    return `Searching the web for "${m[1]!}".`;
  }

  if ((m = t.match(/^(?:add (?:a )?task|todo|add to my tasks)[:\s]+(.+)$/i))) {
    const task = m[1]!;
    setState((s) => ({ tasks: [{ id: uid(), text: task, done: false, createdAt: Date.now() }, ...s.tasks] }));
    return `Added task: ${task}.`;
  }

  // Reminders, alarms and timers.
  if (/\bwindows\b.*\balarm\b|\balarm\b.*\bwindows\b/i.test(t)) {
    const bridge = getBridge();
    if (!bridge) return "Windows scheduled alarms require the DEKAI desktop app on Windows.";
    const parsed = parseReminder(t.replace(/\bwindows\b/gi, ""));
    if (!parsed || parsed.recurrence !== "none") return "Give this Windows alarm a future time. Recurring alarms are available as DEKAI reminders.";
    const alarm = { id: uid(), text: parsed.text, due: parsed.due };
    const result = await bridge.scheduleWindowsAlarm(alarm);
    if (!result.ok) return `Windows alarm was not scheduled: ${result.error ?? "unavailable"}.`;
    setState((s) => ({ reminders: [...s.reminders, { ...alarm, recurrence: "none", done: false, windowsScheduled: true }] }));
    return `Windows Task Scheduler confirmed "${alarm.text}" for ${fmtTime(alarm.due)}. You must be signed in; shutdown and sleep can delay delivery.`;
  }
  if (/\b(remind|reminder|alarm|timer|wake me)\b/i.test(t)) {
    const p = parseReminder(t);
    if (p) {
      setState((s) => ({ reminders: [...s.reminders, { id: uid(), ...p, done: false }] }));
      return `Okay — "${p.text}" at ${fmtTime(p.due)}${p.recurrence !== "none" ? `, repeating ${p.recurrence}` : ""}.`;
    }
    return "I couldn't find a time in that. Try “remind me tomorrow at 8 am to submit my assignment”.";
  }

  // Calendar: show, delete, add.
  if (/\b(show|list|what|what's|whats)\b.*\b(events?|appointments?|meetings?|calendar|schedule)\b/i.test(t)) {
    const now = Date.now();
    const start = new Date(now), end = new Date(now);
    if (/\btoday\b/i.test(t)) { start.setHours(0, 0, 0, 0); end.setHours(23, 59, 59, 999); }
    else if (/\bthis week\b/i.test(t)) { start.setDate(start.getDate() - (start.getDay() + 6) % 7); start.setHours(0, 0, 0, 0); end.setTime(start.getTime()); end.setDate(end.getDate() + 7); }
    else end.setDate(end.getDate() + 7);
    const upcoming = getState().events.filter((e) => e.start >= start.getTime() && e.start < end.getTime()).sort((a, b) => a.start - b.start);
    if (!upcoming.length) return "You have no events in that period.";
    return `Your next events:\n${upcoming.slice(0, 8).map((e) => `• ${e.title} — ${fmtTime(e.start)}`).join("\n")}`;
  }
  if (/\b(delete|cancel|remove)\b.*\b(event|appointment|meeting|deadline)\b/i.test(t)) {
    const words = t.toLowerCase().replace(/\b(delete|cancel|remove|my|the|event|appointment|meeting|deadline|on|please)\b/g, " ").replace(/\s+/g, " ").trim();
    const events = getState().events;
    const match = events.find((e) => words && e.title.toLowerCase().includes(words)) ?? events.find((e) => words.split(" ").some((w) => w.length > 3 && e.title.toLowerCase().includes(w)));
    if (!match) return words ? `I couldn't find an event matching "${words}".` : "Which event should I remove? You can manage events on the Calendar page.";
    setState((s) => ({ events: s.events.filter((e) => e.id !== match.id) }));
    return `Removed "${match.title}" (${fmtTime(match.start)}).`;
  }
  if (/\b(schedule|mark|calendar|appointment|meeting|deadline|event)\b/i.test(t)) {
    const p = parseEvent(t);
    if (p) {
      setState((s) => ({ events: [...s.events, { id: uid(), title: p.title, start: p.start, end: p.end, notes: "" }] }));
      return `Added to your calendar: "${p.title}" on ${fmtTime(p.start)}.`;
    }
  }

  return null;
}
