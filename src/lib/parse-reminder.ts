import type { Recurrence } from "./store";

export type ParsedReminder = { text: string; due: number; recurrence: Recurrence };
export type WhenMatch = { due: number; rest: string };

const WEEKDAYS: Record<string, number> = {
  sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6,
};
const MONTHS: Record<string, number> = {
  january: 0, jan: 0, february: 1, feb: 1, march: 2, mar: 2, april: 3, apr: 3,
  may: 4, june: 5, jun: 5, july: 6, jul: 6, august: 7, aug: 7, september: 8, sep: 8, sept: 8,
  october: 9, oct: 9, november: 10, nov: 10, december: 11, dec: 11,
};
const MONTH_RE = Object.keys(MONTHS).join("|");
const WEEKDAY_RE = Object.keys(WEEKDAYS).join("|");

/**
 * Extracts a local date/time from natural language using the system clock and timezone.
 * Handles: "in 10 minutes", "at 7:30 pm", "7am", "tomorrow", "tonight", "noon",
 * "midnight", "on Friday", "next Monday", "November 10".
 * Returns the due timestamp and the input with the matched parts removed.
 */
export function parseWhen(input: string, now = new Date()): WhenMatch | null {
  let s = ` ${input.trim()} `;

  // Relative: "in 10 minutes", "timer 5 min", "alarm 2 hours"
  const rel = s.match(/\bin\s+(\d+)\s*(seconds?|secs?|s|minutes?|mins?|m|hours?|hrs?|h)\b/i)
    ?? s.match(/\b(?:timer|alarm)\s+(?:for\s+)?(\d+)\s*(seconds?|secs?|s|minutes?|mins?|m|hours?|hrs?|h)\b/i);
  if (rel) {
    const n = Number(rel[1]);
    const u = (rel[2] ?? "").toLowerCase();
    const ms = u.startsWith("h") ? 3600000 : u.startsWith("m") ? 60000 : 1000;
    return { due: now.getTime() + n * ms, rest: s.replace(rel[0], " ").trim() };
  }

  // Clock time: "at 7:30 pm", "at 7pm", "7am", "18:30"
  let hour: number | null = null;
  let minute = 0;
  const at = s.match(/\bat\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/i) ?? s.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i) ?? s.match(/\b(\d{1,2}):(\d{2})\b/);
  if (at) {
    hour = Number(at[1]);
    minute = Number(at[2] ?? 0);
    const ap = at[3]?.toLowerCase();
    if (ap && (hour < 1 || hour > 12)) return null;
    if (ap === "pm" && hour < 12) hour += 12;
    if (ap === "am" && hour === 12) hour = 0;
    if (hour > 23 || minute > 59) return null;
    s = s.replace(at[0], " ");
  } else if (/\bnoon\b/i.test(s)) { hour = 12; s = s.replace(/\bnoon\b/i, " "); }
  else if (/\bmidnight\b/i.test(s)) { hour = 0; s = s.replace(/\bmidnight\b/i, " "); }
  else if (/\btonight\b/i.test(s)) { hour = 20; s = s.replace(/\btonight\b/i, " "); }

  const due = new Date(now);
  due.setSeconds(0, 0);
  let anchored = false;

  // Month + day: "November 10", "on Nov 10th"
  const md = s.match(new RegExp(`\\b(?:on\\s+)?(${MONTH_RE})\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b`, "i"));
  if (md) {
    const month = MONTHS[(md[1] ?? "").toLowerCase()];
    if (month === undefined) return null;
    const day = Number(md[2]);
    due.setDate(1);
    due.setMonth(month);
    due.setDate(day);
    if (due.getMonth() !== month || day < 1) return null;
    due.setHours(hour ?? 9, minute, 0, 0);
    if (due.getTime() <= now.getTime()) due.setFullYear(due.getFullYear() + 1);
    s = s.replace(md[0], " ");
    anchored = true;
  } else {
    // Weekday: "on Friday", "Friday", "next Monday" (next = the one in the coming week)
    const wd = s.match(new RegExp(`\\b(next\\s+|on\\s+)?(${WEEKDAY_RE})\\b`, "i"));
    if (wd) {
      const target = WEEKDAYS[(wd[2] ?? "").toLowerCase()];
      if (target === undefined) return null;
      const today = due.getDay();
      let delta: number;
      if (wd[1]?.trim().toLowerCase() === "next") delta = 7 - ((today + 6) % 7) + ((target + 6) % 7);
      else {
        delta = (target - today + 7) % 7;
        const sameDay = new Date(now); sameDay.setHours(hour ?? 9, minute, 0, 0);
        if (delta === 0 && sameDay.getTime() <= now.getTime()) delta = 7;
      }
      due.setDate(due.getDate() + delta);
      due.setHours(hour ?? 9, minute, 0, 0);
      s = s.replace(wd[0], " ");
      anchored = true;
    } else if (/\btoday\b/i.test(s)) {
      due.setHours(hour ?? 9, minute, 0, 0);
      s = s.replace(/\btoday\b/i, " ");
      anchored = true;
    } else if (/\btomorrow\b/i.test(s)) {
      due.setDate(due.getDate() + 1);
      due.setHours(hour ?? 9, minute, 0, 0);
      s = s.replace(/\btomorrow\b/i, " ");
      anchored = true;
    } else if (/\btonight\b/i.test(input)) {
      due.setHours(20, 0, 0, 0);
      if (due.getTime() <= now.getTime()) due.setDate(due.getDate() + 1);
      anchored = true;
    } else if (hour !== null) {
      due.setHours(hour, minute, 0, 0);
      if (due.getTime() <= now.getTime()) due.setDate(due.getDate() + 1);
      anchored = true;
    }
  }

  if (!anchored) return null;
  return { due: due.getTime(), rest: s.replace(/\s+/g, " ").trim() };
}

/**
 * Parses phrases like:
 *  "remind me to call mom in 10 minutes", "timer 5 min", "alarm at 7:30 am",
 *  "remind me tomorrow at 9 to pay bills", "every day at 8pm take medicine",
 *  "remind me next Monday at 9 to submit the report".
 */
export function parseReminder(input: string, now = new Date()): ParsedReminder | null {
  let recurrence: Recurrence = "none";
  if (/\b(every ?day|daily)\b/i.test(input)) recurrence = "daily";
  else if (new RegExp(`\\b(every ?week|weekly|every\\s+(?:${WEEKDAY_RE}))\\b`, "i").test(input)) recurrence = "weekly";

  const w = parseWhen(input, now);
  if (!w) return null;

  const text = w.rest
    .replace(/\b(remind me( to)?|set (an? )?(reminder|alarm|timer)( to| for)?|reminder|timer|alarm|every ?day|daily|every ?week|weekly|every|to)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  return { text: text || "Reminder", due: w.due, recurrence };
}
