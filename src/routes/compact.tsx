import { createFileRoute } from "@tanstack/react-router";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { Check, Ear, Loader2, Maximize2, Mic, MicOff, Send, Square, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Orb, type OrbState } from "@/components/Orb";
import { useVoice } from "@/hooks/use-voice";
import { useHandsFree } from "@/hooks/use-hands-free";
import { getBridge } from "@/lib/bridge";
import { runCommand } from "@/lib/commands";
import { getState, setState, uid, useStore } from "@/lib/store";
import { useHydrated } from "@/hooks/use-hydrated";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { localClockContext } from "@/lib/clock";
import { usePublishAssistantState } from "@/hooks/use-assistant-state";

export const Route = createFileRoute("/compact")({
  head: () => ({
    meta: [
      { title: "DEKAI – Compact" },
      { name: "description", content: "DEKAI compact assistant for voice, chat and reminders." },
      { property: "og:title", content: "DEKAI – Compact" },
      { property: "og:description", content: "DEKAI compact assistant for voice, chat and reminders." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CompactPage,
});

const textOf = (m: UIMessage) => m.parts.map((p) => (p.type === "text" ? p.text : "")).join("");
const QUICK = ["What time is it?", "Remind me in 10 minutes to stretch", "Open calculator"];

function CompactPage() {
  const hydrated = useHydrated();
  const threads = useStore((s) => s.threads);
  const latest = [...threads].sort((a, b) => b.updatedAt - a.updatedAt)[0];
  if (!hydrated) return null;
  return <CompactChat key={latest?.id ?? "new"} threadId={latest?.id} />;
}

function CompactChat({ threadId }: { threadId?: string | undefined }) {
  const [id] = useState(() => threadId ?? uid());
  const [input, setInput] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const voice = useVoice((t) => send(t), setInput);
  const handsFree = useHandsFree(async () => {
    if (voice.listening || voice.processing || busy) return;
    await voice.speak("Yes, how can I help?");
    await voice.listen();
  });

  useEffect(() => {
    if (!getState().threads.find((t) => t.id === id)) {
      setState((s) => ({ threads: [{ id, title: "New conversation", updatedAt: Date.now(), messages: [] }, ...s.threads] }));
    }
  }, [id]);

  const { messages, sendMessage, setMessages, status, error } = useChat({
    id,
    messages: getState().threads.find((t) => t.id === id)?.messages ?? [],
    transport: new DefaultChatTransport({
      api: "/api/chat",
      fetch: (url, init) => {
        const body = JSON.parse(String(init?.body ?? "{}"));
        Object.assign(body, localClockContext());
        return fetch(url, { ...init, body: JSON.stringify(body) });
      },
    }),
    onFinish: ({ message }) => voice.speak(textOf(message)),
  });

  useEffect(() => {
    if (status === "streaming" || status === "submitted" || messages.length === 0) return;
    setState((s) => ({
      threads: s.threads.map((t) => t.id === id ? {
        ...t, messages, updatedAt: Date.now(),
        title: t.title === "New conversation" && messages[0] ? textOf(messages[0]).slice(0, 40) || t.title : t.title,
      } : t),
    }));
  }, [messages, status, id]);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, status]);
  useEffect(() => { if (voice.interim) setInput(voice.interim); }, [voice.interim]);

  async function send(raw: string) {
    const text = raw.trim();
    if (!text || status === "streaming" || status === "submitted") return;
    setInput("");
    const reply = await runCommand(text);
    if (reply) {
      setMessages((ms) => [...ms,
        { id: uid(), role: "user", parts: [{ type: "text", text }] },
        { id: uid(), role: "assistant", parts: [{ type: "text", text: reply }] }]);
      voice.speak(reply);
    } else {
      sendMessage({ text });
    }
  }

  const busy = status === "submitted" || status === "streaming";
  const orbState: OrbState = voice.error ? "error" : voice.listening ? "listening" : voice.processing || busy ? "thinking" : voice.speaking ? "speaking" : "idle";
  usePublishAssistantState(orbState);
  const recent = messages.slice(-4);

  return (
    <div className="flex h-screen flex-col bg-background">
      <div className="drag-region flex items-center gap-2 border-b border-border px-3 py-2">
        <Orb size={22} />
        <span className="flex-1 text-xs font-semibold text-muted-foreground">DEKAI</span>
        {handsFree.enabled && (
          <span title={handsFree.error} className={cn("no-drag flex items-center gap-1 text-[10px]", handsFree.status === "error" ? "text-destructive" : "text-success")}>
            <Ear className="h-3 w-3" /> {handsFree.status === "armed" ? "Listening locally" : handsFree.status === "error" ? "Wake setup needed" : "Wake paused"}
          </span>
        )}
        <button aria-label="Expand to full window" onClick={() => getBridge()?.expandFull()} className="no-drag rounded p-1 text-muted-foreground hover:bg-accent"><Maximize2 className="h-3.5 w-3.5" /></button>
        <button aria-label="Hide" onClick={() => getBridge()?.closeCompact()} className="no-drag rounded p-1 text-muted-foreground hover:bg-accent"><X className="h-3.5 w-3.5" /></button>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto px-3 py-3">
        {recent.length === 0 && (
          <div className="flex flex-col items-center gap-2 py-6 text-center">
            <Orb state={orbState} size={72} />
            <p className="text-xs text-muted-foreground">
              {handsFree.enabled ? "Say “Hey DEKAI” or type below." : "Type below or tap the mic."}
            </p>
          </div>
        )}
        {recent.map((m) => (
          <div key={m.id} className={cn("flex", m.role === "user" && "justify-end")}>
            <div className={cn("max-w-[88%] whitespace-pre-wrap text-xs leading-relaxed", m.role === "user" ? "rounded-2xl rounded-br-sm bg-brand px-3 py-2 text-primary-foreground" : "text-foreground")}>
              {textOf(m)}
            </div>
          </div>
        ))}
        {busy && <p className="text-xs text-muted-foreground">Thinking…</p>}
        {(error || voice.error) && <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-2 py-1.5 text-xs text-destructive">{voice.error ?? error?.message}</p>}
        <div ref={endRef} />
      </div>

      <div className="border-t border-border p-2">
        {voice.interim && <p className="mb-1 truncate px-1 text-xs text-muted-foreground">{voice.interim}</p>}
        <form onSubmit={(e) => { e.preventDefault(); send(input); }} className="glass flex items-center gap-1.5 rounded-xl p-1.5">
          <Button variant="ghost" size="icon" type="button" aria-label={voice.listening ? "Stop recording" : "Speak"} disabled={!voice.supported || voice.processing || busy}
            onClick={voice.listening ? voice.stop : () => voice.listen({ submit: false })}
            className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-lg transition disabled:opacity-40", voice.listening ? "bg-brand text-primary-foreground" : "hover:bg-accent")}>
            {voice.processing ? <Loader2 className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" /> : voice.listening ? <MicOff className="h-3.5 w-3.5" /> : voice.state === "success" ? <Check className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
          </Button>
          {voice.speaking && <Button variant="ghost" size="icon" type="button" aria-label="Stop speaking" onClick={voice.hush}><Square className="h-3.5 w-3.5" /></Button>}
          <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Message DEKAI…" className="min-w-0 flex-1 bg-transparent px-1 text-sm outline-none placeholder:text-muted-foreground" />
          <button type="submit" aria-label="Send" disabled={!input.trim() || busy} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand text-primary-foreground disabled:opacity-40"><Send className="h-3.5 w-3.5" /></button>
        </form>
        <div className="mt-1.5 flex flex-wrap gap-1">
          {QUICK.map((q) => (
            <button key={q} onClick={() => send(q)} className="rounded-full border border-border px-2 py-0.5 text-[10px] text-muted-foreground hover:bg-accent">{q}</button>
          ))}
        </div>
      </div>
    </div>
  );
}
