import { createParser } from "eventsource-parser";

export async function readTranscript(response: Response, onDelta: (text: string) => void) {
  if (!response.ok) {
    const payload = await response.json().catch(() => null) as { error?: string | { message?: string }; message?: string } | null;
    const message = typeof payload?.error === "string" ? payload.error : payload?.error?.message ?? payload?.message;
    throw new Error(message || (response.status === 429 ? "Voice transcription is busy. Please wait before trying again." : "Voice transcription failed. Please try again."));
  }
  if (!response.headers.get("content-type")?.includes("text/event-stream") || !response.body) throw new Error("Voice transcription returned an unexpected response.");
  let text = "", done = false, streamError = "";
  const parser = createParser({ onEvent(event) {
    if (event.data === "[DONE]") return;
    const data = JSON.parse(event.data) as { type?: string; delta?: string; text?: string; error?: { message?: string }; message?: string };
    const type = data.type ?? event.event;
    if (type === "transcript.text.delta") { text += data.delta ?? ""; onDelta(text); }
    if (type === "transcript.text.done") { text = data.text ?? text; done = true; }
    if (type === "error" || data.error) streamError = data.error?.message ?? data.message ?? "Voice transcription failed.";
  } });
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  try {
    while (true) {
      const next = await reader.read();
      if (next.done) break;
      parser.feed(decoder.decode(next.value, { stream: true }));
    }
    parser.feed(decoder.decode());
    if (streamError) throw new Error(streamError);
    if (!done) throw new Error("Voice transcription was interrupted. Please record again.");
    if (!text.trim()) throw new Error("No speech was detected. Please record again.");
    return text.trim();
  } finally { reader.releaseLock(); }
}