import { parseWhen } from "./parse-reminder";

export type ParsedEvent = { title: string; start: number; end: number | null };

/**
 * Parses calendar phrases like:
 *  "schedule a meeting tomorrow at 3 pm", "mark November 10 as my assignment deadline",
 *  "add dentist appointment on Friday at 9am".
 */
export function parseEvent(input: string, now = new Date()): ParsedEvent | null {
  const w = parseWhen(input, now);
  if (!w) return null;
  const title = w.rest
    .replace(/\b(schedule|mark|add|book|create|put|calendar|on|at|as|my|a|an|the|to|for|in)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  return { title: title || "Event", start: w.due, end: null };
}
