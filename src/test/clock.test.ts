import { describe, expect, it } from "vitest";
import { advanceOccurrence, formatLocalTime, localClockContext } from "@/lib/clock";
import { parseReminder } from "@/lib/parse-reminder";

describe("device clock and reminders", () => {
  const now = new Date(2026, 10, 5, 10);
  it("tomorrow at 7 AM uses November 6 at 7", () => {
    expect(parseReminder("remind me tomorrow at 7 AM to study", now)?.due).toBe(new Date(2026, 10, 6, 7).getTime());
  });
  it("every Monday at 9 is weekly", () => {
    expect(parseReminder("remind me every Monday at 9 AM to attend class", now)).toEqual({ text: "attend class", due: new Date(2026, 10, 9, 9).getTime(), recurrence: "weekly" });
  });
  it("today never silently becomes tomorrow", () => {
    expect(parseReminder("remind me today at 8 AM to study", now)?.due).toBe(new Date(2026, 10, 5, 8).getTime());
  });
  it("accepts bare 24-hour time", () => {
    expect(parseReminder("alarm 18:30", now)?.due).toBe(new Date(2026, 10, 5, 18, 30).getTime());
  });
  it("next Monday on Sunday is tomorrow, not the following week", () => {
    expect(parseReminder("remind me next Monday at 9 AM to study", new Date(2026, 10, 8, 10))?.due).toBe(new Date(2026, 10, 9, 9).getTime());
  });
  it("rejects impossible dates and AM hours", () => {
    expect(parseReminder("remind me February 30 at 9 AM", now)).toBeNull();
    expect(parseReminder("alarm at 19 AM", now)).toBeNull();
  });
  it("missed daily reminders advance once to a future local hour", () => {
    expect(advanceOccurrence(new Date(2026, 10, 1, 8).getTime(), "daily", now.getTime())).toBe(new Date(2026, 10, 6, 8).getTime());
  });
  it("supports both 12 and 24 hour formats", () => {
    expect(formatLocalTime(new Date(2026, 10, 5, 18, 30), "12")).toMatch(/6:30/);
    expect(formatLocalTime(new Date(2026, 10, 5, 18, 30), "24")).toBe("18:30");
  });
  it("request clock includes the current device year and timezone", () => {
    expect(localClockContext(now).clientNow).toContain("2026");
    expect(localClockContext(now).timeZone).toBe(Intl.DateTimeFormat().resolvedOptions().timeZone);
  });
});