import { useEffect, useState } from "react";

export type TimeFormat = "system" | "12" | "24";
export function formatLocalTime(value: number | Date, timeFormat: TimeFormat = "system") {
  return new Date(value).toLocaleTimeString([], { hour: "numeric", minute: "2-digit", ...(timeFormat === "system" ? {} : { hour12: timeFormat === "12" }) });
}
export function formatLocalDateTime(value: number | Date, timeFormat: TimeFormat = "system") {
  return `${new Date(value).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" })}, ${formatLocalTime(value, timeFormat)}`;
}
export function localClockContext(now = new Date()) {
  return { clientNow: now.toLocaleString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric", hour: "numeric", minute: "2-digit", second: "2-digit" }), timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone };
}
export function useLocalClock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const timer = window.setInterval(tick, 1000);
    window.addEventListener("focus", tick);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", tick); };
  }, []);
  return now;
}
/** Advance by local calendar days, keeping wall-clock hours through DST. */
export function advanceOccurrence(due: number, recurrence: "none" | "daily" | "weekly", now = Date.now()): number | null {
  if (recurrence === "none") return null;
  const date = new Date(due);
  do { date.setDate(date.getDate() + (recurrence === "daily" ? 1 : 7)); } while (date.getTime() <= now);
  return date.getTime();
}