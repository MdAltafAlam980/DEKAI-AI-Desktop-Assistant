import { describe, expect, it } from "vitest";
import { parseEvent } from "@/lib/parse-event";

const now = new Date(2026, 10, 5, 10, 0, 0); // Thursday Nov 5, 2026, 10:00

describe("parseEvent", () => {
  it("schedules a meeting tomorrow at 3 pm", () => {
    const e = parseEvent("schedule a meeting tomorrow at 3 pm", now)!;
    expect(e.title).toBe("meeting");
    const d = new Date(e.start);
    expect(d.getDate()).toBe(6);
    expect(d.getHours()).toBe(15);
  });
  it("marks a deadline on a month day", () => {
    const e = parseEvent("mark November 10 as my assignment deadline", now)!;
    expect(e.title).toBe("assignment deadline");
    const d = new Date(e.start);
    expect(d.getMonth()).toBe(10);
    expect(d.getDate()).toBe(10);
  });
  it("parses a weekday appointment", () => {
    const e = parseEvent("dentist appointment on Friday at 9am", now)!;
    expect(e.title).toBe("dentist appointment");
    const d = new Date(e.start);
    expect(d.getDate()).toBe(6);
    expect(d.getHours()).toBe(9);
  });
  it("returns null without a date or time", () => {
    expect(parseEvent("schedule a meeting", now)).toBeNull();
  });
});
