export const MAX_AUDIO_BYTES = 24 * 1024 * 1024;
export const RECORDING_TYPES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"];

export function audioExtension(type: string) {
  switch (type.split(";")[0]?.toLowerCase()) {
    case "audio/webm": return "webm";
    case "audio/mp4": return "mp4";
    case "audio/wav": case "audio/x-wav": return "wav";
    default: return null;
  }
}

export function microphoneError(error: unknown) {
  const name = error && typeof error === "object" && "name" in error ? error.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") return "Microphone permission was denied. Allow microphone access in Chrome’s site settings or Windows Settings → Privacy & security → Microphone, then try again.";
  if (name === "NotFoundError") return "No microphone was found. Connect a microphone and try again.";
  if (name === "NotReadableError") return "The microphone is unavailable or in use. Close other recording apps and try again.";
  return error instanceof Error ? error.message : "Could not record audio. Please try again.";
}