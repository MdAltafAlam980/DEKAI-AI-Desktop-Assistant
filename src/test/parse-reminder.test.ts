import { describe, expect, it } from "vitest";
import { parseReminder } from "@/lib/parse-reminder";

const now = new Date(2026, 10, 5, 10, 0, 0);

describe("parseReminder", () => {
  it("relative minutes", () => {
    const r = parseReminder("remind me to call mom in 10 minutes", now)!;
    expect(r.due - now.getTime()).toBe(600000);
    expect(r.text).toBe("call mom");
  });
  it("timer", () => {
    expect(parseReminder("timer 5 min", now)!.due - now.getTime()).toBe(300000);
  });
  it("clock time pm", () => {
    expect(new Date(parseReminder("remind me at 7:30 pm to cook", now)!.due).getHours()).toBe(19);
  });
  it("past time rolls to tomorrow", () => {
    expect(new Date(parseReminder("alarm at 8 am", now)!.due).getDate()).toBe(6);
  });
  it("daily recurrence", () => {
    expect(parseReminder("every day at 9 pm take medicine", now)!.recurrence).toBe("daily");
  });
  it("no time returns null", () => {
    expect(parseReminder("buy milk", now)).toBeNull();
  });
  it("tonight means 8 pm today", () => {
    const r = parseReminder("remind me tonight to water plants", now)!;
    const d = new Date(r.due);
    expect(d.getHours()).toBe(20);
    expect(d.getDate()).toBe(5);
  });
  it("noon means 12 pm", () => {
    expect(new Date(parseReminder("remind me at noon to eat", now)!.due).getHours()).toBe(12);
  });
  it("bare weekday picks the next occurrence", () => {
    // now is Thursday Nov 5; Friday is Nov 6
    const r = parseReminder("remind me on Friday at 9 am to call the bank", now)!;
    const d = new Date(r.due);
    expect(d.getDate()).toBe(6);
    expect(d.getHours()).toBe(9);
  });
  it("next Monday means the Monday of the coming week", () => {
    // Thursday Nov 5 → next Monday is Nov 9
    const d = new Date(parseReminder("remind me next Monday at 9 to submit the report", now)!.due);
    expect(d.getDate()).toBe(9);
    expect(d.getDay()).toBe(1);
  });
  it("month and day", () => {
    const d = new Date(parseReminder("remind me on November 10 to pay rent", now)!.due);
    expect(d.getMonth()).toBe(10);
    expect(d.getDate()).toBe(10);
  });
});
