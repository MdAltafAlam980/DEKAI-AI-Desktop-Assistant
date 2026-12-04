import { useCallback, useEffect, useRef, useState } from "react";
import { getState } from "@/lib/store";
import { MAX_AUDIO_BYTES, RECORDING_TYPES, audioExtension, microphoneError } from "@/lib/voice-audio";
import { readTranscript } from "@/lib/voice-transcript";

const LIVE_INTERVAL_MS = 3000;

async function transcribeBlob(blob: Blob, extension: string, signal?: AbortSignal | null, onPartial: (text: string) => void = () => {}) {
  const form = new FormData();
  form.append("file", blob, `voice.${extension}`);
  const response = await fetch("/api/transcribe", { method: "POST", headers: { "X-DEKAI-Voice": "1" }, body: form, ...(signal ? { signal } : {}) });
  return readTranscript(response, onPartial);
}

export function useVoice(onFinal: (text: string) => void, onDraft?: (text: string) => void) {
  const [state, setVoiceState] = useState<"idle" | "permission" | "recording" | "processing" | "success" | "error">("idle");
  const [speaking, setSpeaking] = useState(false);
  const [interim, setInterim] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [supported, setSupported] = useState(false);
  const rec = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const upload = useRef<AbortController | null>(null);
  const liveTimer = useRef<number | null>(null);
  const liveBusy = useRef(false);
  const liveUpload = useRef<AbortController | null>(null);
  const silenceCleanup = useRef<(() => void) | null>(null);
  const active = useRef(false);
  const mounted = useRef(true);
  const cb = useRef(onFinal);
  cb.current = onFinal;
  const draft = useRef(onDraft); draft.current = onDraft;

  useEffect(() => {
    mounted.current = true;
    setSupported(!!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== "undefined");
    return () => {
      mounted.current = false;
      upload.current?.abort();
      liveUpload.current?.abort();
      silenceCleanup.current?.();
      if (liveTimer.current) window.clearInterval(liveTimer.current);
      if (rec.current) { rec.current.onstop = null; if (rec.current.state !== "inactive") rec.current.stop(); }
      stream.current?.getTracks().forEach((track) => track.stop());
      window.speechSynthesis?.cancel();
    };
  }, []);

  const listen = useCallback(async (options?: { submit?: boolean }) => {
    if (active.current) return;
    const fail = (message: string) => { if (mounted.current) { setError(message); setVoiceState("error"); } active.current = false; };
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") { fail("Microphone recording isn’t supported here. Use current Chrome or the DEKAI desktop app."); return; }
    const mimeType = RECORDING_TYPES.find((type) => MediaRecorder.isTypeSupported(type));
    if (!mimeType) { fail("No supported recording format is available. Update Chrome or the DEKAI desktop app."); return; }
    active.current = true;
    setError(null); setInterim(""); setVoiceState("permission");
    window.speechSynthesis?.cancel();
    setSpeaking(false);
    try {
      const micId = getState().settings.micId;
      const mic = await navigator.mediaDevices.getUserMedia({ audio: micId ? { deviceId: { exact: micId } } : true, video: false });
      if (!mounted.current) { mic.getTracks().forEach((track) => track.stop()); return; }
      stream.current = mic;
      const recorder = new MediaRecorder(mic, { mimeType, audioBitsPerSecond: 64000 });
      rec.current = recorder;
      const chunks: Blob[] = [];
      let bytes = 0, invalid = false;
      recorder.ondataavailable = (event) => {
        if (event.data.size) { bytes += event.data.size; chunks.push(event.data); }
        if (bytes > MAX_AUDIO_BYTES) { invalid = true; if (recorder.state !== "inactive") recorder.stop(); fail("Recording is too large. Record a shorter message."); }
      };
      recorder.onerror = () => { invalid = true; mic.getTracks().forEach((track) => track.stop()); fail("Audio recording failed. Please try again."); };
      recorder.onstop = async () => {
        silenceCleanup.current?.(); silenceCleanup.current = null;
        liveUpload.current?.abort();
        if (liveTimer.current) { window.clearInterval(liveTimer.current); liveTimer.current = null; }
        mic.getTracks().forEach((track) => track.stop()); stream.current = null; rec.current = null;
        if (!mounted.current || invalid) return;
        const type = recorder.mimeType || mimeType;
        const extension = audioExtension(type);
        const blob = new Blob(chunks, { type });
        if (!extension) { fail("Unsupported audio format. Please update your app."); return; }
        if (blob.size < 1024) { fail("The recording is empty or too short. Please record again."); return; }
        setVoiceState("processing");
        const controller = new AbortController(); upload.current = controller;
        try {
          const transcript = await transcribeBlob(blob, extension, controller.signal, (text) => { if (mounted.current) setInterim(text); });
          if (mounted.current) { setInterim(transcript); setVoiceState("success"); if (options?.submit === false) draft.current?.(transcript); else cb.current(transcript); }
        } catch (error) {
          if (!controller.signal.aborted) fail(error instanceof TypeError ? "Could not connect to voice transcription. Check your internet connection and try again." : microphoneError(error));
        } finally { upload.current = null; active.current = false; }
      };
      // Collect chunks, but send only the complete container after stop.
      recorder.start(1000);
      setVoiceState("recording");
      // Finish after speech followed by silence, with a hard duration limit.
      if (typeof AudioContext !== "undefined") {
        const context = new AudioContext();
        const analyser = context.createAnalyser(); analyser.fftSize = 1024;
        context.createMediaStreamSource(mic).connect(analyser);
        const samples = new Float32Array(analyser.fftSize);
        let heardSpeech = false, lastSpeech = Date.now();
        const started = Date.now();
        const timer = window.setInterval(() => {
          analyser.getFloatTimeDomainData(samples);
          const rms = Math.sqrt(samples.reduce((sum, value) => sum + value * value, 0) / samples.length);
          if (rms > 0.018) { heardSpeech = true; lastSpeech = Date.now(); }
          if (recorder.state === "recording" && ((heardSpeech && Date.now() - lastSpeech > 1700) || Date.now() - started > 120000)) recorder.stop();
        }, 150);
        silenceCleanup.current = () => { window.clearInterval(timer); void context.close().catch(() => {}); };
      }
      // Live transcription: every few seconds transcribe the audio recorded so far and
      // show it as interim text. Each pass re-transcribes the whole clip, so words are
      // never duplicated; the final pass after stop produces the submitted text.
      const extension = audioExtension(mimeType);
      if (extension) {
        liveTimer.current = window.setInterval(() => {
          if (liveBusy.current || !chunks.length || !mounted.current || !rec.current) return;
          const partial = new Blob(chunks, { type: mimeType });
          if (partial.size < 8192) return;
          liveBusy.current = true;
          const controller = new AbortController(); liveUpload.current = controller;
          transcribeBlob(partial, extension, controller.signal, (text) => { if (mounted.current && rec.current === recorder && recorder.state === "recording") setInterim(text); })
            .then((text) => { if (mounted.current && rec.current === recorder && recorder.state === "recording") setInterim(text); })
            .catch(() => { /* interim failures are silent; the final pass reports errors */ })
            .finally(() => { liveBusy.current = false; });
        }, LIVE_INTERVAL_MS);
      }
    } catch (error) {
      stream.current?.getTracks().forEach((track) => track.stop()); stream.current = null;
      fail(microphoneError(error));
    }
  }, []);

  const stop = useCallback(() => { if (rec.current?.state === "recording") rec.current.stop(); }, []);

  const speak = useCallback((text: string): Promise<void> => {
    const s = getState().settings;
    if (!s.voiceEnabled || !window.speechSynthesis) return Promise.resolve();
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text.replace(/[*#`_>]/g, ""));
    const v = window.speechSynthesis.getVoices().find((x) => x.name === s.voiceName);
    if (v) u.voice = v;
    u.rate = s.rate; u.pitch = s.pitch;
    return new Promise((resolve) => {
      u.onstart = () => setSpeaking(true);
      u.onend = u.onerror = () => { setSpeaking(false); resolve(); };
      window.speechSynthesis.speak(u);
    });
  }, []);

  const hush = useCallback(() => { window.speechSynthesis?.cancel(); setSpeaking(false); }, []);

  return { state, listening: state === "recording", processing: state === "processing", speaking, interim, error, supported, listen, stop, speak, hush };
}
