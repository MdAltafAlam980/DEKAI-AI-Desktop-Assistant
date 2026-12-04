import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Ear } from "lucide-react";
import { DesktopOnly } from "@/components/DesktopOnly";
import { PageHeader } from "@/components/PageHeader";
import { Switch } from "@/components/ui/switch";
import { getBridge, notify } from "@/lib/bridge";
import { setState, useStore, type Settings } from "@/lib/store";
import { useHydrated } from "@/hooks/use-hydrated";
import { useHandsFree } from "@/hooks/use-hands-free";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [
      { title: "DEKAI – Settings" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "description", content: "Personalize DEKAI's voice, startup and window behavior." },
      { property: "og:title", content: "DEKAI – Settings" },
      { property: "og:description", content: "Personalize DEKAI's voice, startup and window behavior." },
    ],
  }),
  component: SettingsPage,
});

function SettingsPage() {
  const h = useHydrated();
  const s = useStore((x) => x.settings);
  const bridge = h ? getBridge() : null;
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [mics, setMics] = useState<MediaDeviceInfo[]>([]);
  const [micError, setMicError] = useState("");
  const wake = useHandsFree(() => {});
  useEffect(() => {
    if (!window.speechSynthesis) return;
    const load = () => setVoices(window.speechSynthesis.getVoices());
    load();
    window.speechSynthesis.onvoiceschanged = load;
  }, []);
  const listMics = async () => {
    setMicError("");
    try {
      // Labels are only available after microphone permission is granted.
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
      setMics((await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "audioinput"));
    } catch {
      setMicError("Microphone permission was denied. Allow it in the browser or Windows privacy settings.");
    }
  };
  const set = (p: Partial<Settings>) => setState((st) => ({ settings: { ...st.settings, ...p } }));
  const test = () => {
    const u = new SpeechSynthesisUtterance("Hi, I'm DEKAI. How can I help?");
    const v = voices.find((x) => x.name === s.voiceName); if (v) u.voice = v;
    u.rate = s.rate; u.pitch = s.pitch; window.speechSynthesis.cancel(); window.speechSynthesis.speak(u);
  };
  if (!h) return null;

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-6 md:p-10">
      <PageHeader title="Settings" />
      <Section title="Profile">
        <Field label="Your name"><input value={s.name} onChange={(e) => set({ name: e.target.value })} className="w-56 rounded-md border border-input bg-transparent px-3 py-1.5 text-sm" /></Field>
      </Section>
      <Section title="Voice">
        <Field label="Speak replies aloud"><Switch checked={s.voiceEnabled} onCheckedChange={(v) => set({ voiceEnabled: v })} /></Field>
        <Field label="Voice">
          <select value={s.voiceName} onChange={(e) => set({ voiceName: e.target.value })} className="w-56 rounded-md border border-input bg-card px-2 py-1.5 text-sm">
            <option value="">System default</option>
            {voices.map((v) => <option key={v.name} value={v.name}>{v.name}</option>)}
          </select>
        </Field>
        <Field label={`Speed (${s.rate.toFixed(1)}×)`}><input type="range" min={0.5} max={2} step={0.1} value={s.rate} onChange={(e) => set({ rate: Number(e.target.value) })} className="w-56 accent-primary" /></Field>
        <Field label={`Pitch (${s.pitch.toFixed(1)})`}><input type="range" min={0.5} max={2} step={0.1} value={s.pitch} onChange={(e) => set({ pitch: Number(e.target.value) })} className="w-56 accent-primary" /></Field>
        <div className="flex gap-2">
          <button onClick={test} className="rounded-lg border border-border px-3 py-1.5 text-sm hover:bg-accent">Test voice</button>
          <button onClick={() => notify("DEKAI", "Notifications are working.")} className="rounded-lg border border-border px-3 py-1.5 text-sm hover:bg-accent">Test notification</button>
        </div>
      </Section>
      <Section title="Hands-free listening">
        <Field label="“Hey DEKAI” wake word">
          <Switch disabled={!bridge} checked={s.handsFree} onCheckedChange={(v) => set({ handsFree: v })} />
        </Field>
        {s.handsFree && (
          <p className="flex items-start gap-2 rounded-lg border border-border bg-accent/40 p-3 text-xs text-muted-foreground">
            <Ear className="mt-0.5 h-4 w-4 shrink-0 text-success" />
            {wake.error ?? (wake.status === "armed" ? "Microphone active — local wake detection. Wake audio is never uploaded." : wake.status === "starting" ? "Starting local microphone listener…" : "Wake microphone paused.")}
          </p>
        )}
        <Field label="Microphone">
          <select value={s.micId} onChange={(e) => set({ micId: e.target.value })} className="w-56 rounded-md border border-input bg-card px-2 py-1.5 text-sm">
            <option value="">System default</option>
            {mics.map((d) => <option key={d.deviceId} value={d.deviceId}>{d.label || "Microphone"}</option>)}
          </select>
        </Field>
        <div className="flex items-center gap-2">
          <button onClick={listMics} className="rounded-lg border border-border px-3 py-1.5 text-sm hover:bg-accent">List microphones</button>
          {micError && <p className="text-xs text-destructive">{micError}</p>}
        </div>
      </Section>
      <Section title="Notifications">
        <Field label="Reminder sound"><Switch checked={s.notifySound} onCheckedChange={(v) => set({ notifySound: v })} /></Field>
        <Field label="Speak reminders aloud"><Switch checked={s.speakReminders} onCheckedChange={(v) => set({ speakReminders: v })} /></Field>
      </Section>
      <Section title="Desktop">
        {!bridge && <DesktopOnly feature="These options" />}
        <Field label="Floating icon on desktop"><Switch disabled={!bridge} checked={s.floatingIcon} onCheckedChange={(v) => { set({ floatingIcon: v }); bridge?.setFloating(v); }} /></Field>
        <Field label="Always on top"><Switch disabled={!bridge} checked={s.alwaysOnTop} onCheckedChange={(v) => { set({ alwaysOnTop: v }); bridge?.setAlwaysOnTop(v); }} /></Field>
        <Field label="Start with Windows"><Switch disabled={!bridge} checked={s.startWithWindows} onCheckedChange={(v) => { set({ startWithWindows: v }); bridge?.setStartWithWindows(v); }} /></Field>
        <div className="flex gap-2">
          <button disabled={!bridge} onClick={() => bridge?.toggleCompact()} className="rounded-lg border border-border px-3 py-1.5 text-sm hover:bg-accent disabled:opacity-40">Compact floating window</button>
          <button disabled={!bridge} onClick={() => bridge?.minimizeToTray()} className="rounded-lg border border-border px-3 py-1.5 text-sm hover:bg-accent disabled:opacity-40">Minimize to tray</button>
        </div>
        <p className="text-xs text-muted-foreground">Global shortcut: <kbd className="rounded border border-border px-1.5">Ctrl</kbd> + <kbd className="rounded border border-border px-1.5">Space</kbd> shows or hides the compact assistant.</p>
      </Section>
      <Section title="Date and time">
        <Field label="Time format">
          <select aria-label="Time format" value={s.timeFormat} onChange={(e) => set({ timeFormat: e.target.value as Settings["timeFormat"] })} className="w-56 rounded-md border border-input bg-card px-2 py-1.5 text-sm">
            <option value="system">System default</option><option value="12">12-hour</option><option value="24">24-hour</option>
          </select>
        </Field>
        <p className="text-xs text-muted-foreground">{Intl.DateTimeFormat().resolvedOptions().timeZone}</p>
      </Section>
      <Section title="Data">
        <Button variant="outline" onClick={() => { set({ handsFree: false }); void bridge?.setWakeListening(false); window.speechSynthesis?.cancel(); }}>Stop local listening</Button>
        <button onClick={() => { if (confirm("Delete all conversations?")) setState(() => ({ threads: [] })); }} className="rounded-lg border border-destructive/50 px-3 py-1.5 text-sm text-destructive hover:bg-destructive/10">Clear conversation history</button>
      </Section>
    </div>
  );
}

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="glass space-y-4 rounded-xl p-5"><h2 className="text-sm font-semibold text-muted-foreground">{title}</h2>{children}</section>
);
const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="flex items-center justify-between gap-4 text-sm"><span>{label}</span>{children}</div>
);
