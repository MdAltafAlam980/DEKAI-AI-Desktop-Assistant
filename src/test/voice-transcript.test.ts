import { describe, expect, it } from "vitest";
import { readTranscript } from "@/lib/voice-transcript";
import { audioExtension, microphoneError } from "@/lib/voice-audio";

const sse = (...events: object[]) => new Response(events.map((event) => `data: ${JSON.stringify(event)}\n\n`).join(""), { headers: { "content-type": "text/event-stream" } });

describe("voice transcription", () => {
  it("returns a completed spoken command exactly to the submission flow", async () => {
    const transcript = await readTranscript(sse({ type: "transcript.text.delta", delta: "add task" }, { type: "transcript.text.done", text: "add task buy milk" }), () => {});
    expect(transcript).toBe("add task buy milk");
  });
  it("rejects an interrupted stream instead of submitting a partial command", async () => {
    await expect(readTranscript(sse({ type: "transcript.text.delta", delta: "remind me" }), () => {})).rejects.toThrow("interrupted");
  });
  it("rejects speechless recordings", async () => {
    await expect(readTranscript(sse({ type: "transcript.text.done", text: " " }), () => {})).rejects.toThrow("No speech");
  });
  it("surfaces upstream safe errors without retrying", async () => {
    await expect(readTranscript(Response.json({ error: { message: "Microphone audio is invalid" } }, { status: 400 }), () => {})).rejects.toThrow("Microphone audio is invalid");
  });
  it("rejects stream errors even if a completed event follows", async () => {
    await expect(readTranscript(sse({ type: "error", message: "Access denied" }, { type: "transcript.text.done", text: "hello" }), () => {})).rejects.toThrow("Access denied");
  });
  it("recognizes the actual recording container and rejects unsupported formats", () => {
    expect(audioExtension("audio/webm;codecs=opus")).toBe("webm");
    expect(audioExtension("audio/mp4")).toBe("mp4");
    expect(audioExtension("audio/wav")).toBe("wav");
    expect(audioExtension("audio/ogg")).toBeNull();
  });
  it("identifies denied microphone permission", () => {
    expect(microphoneError(new DOMException("denied", "NotAllowedError"))).toContain("permission was denied");
  });
});