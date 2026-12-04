import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { Check, Ear, Loader2, Mic, MicOff, Plus, Send, Square, Trash2, Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Orb, type OrbState } from "@/components/Orb";
import { useVoice } from "@/hooks/use-voice";
import { useHandsFree } from "@/hooks/use-hands-free";
import { runCommand } from "@/lib/commands";
import { getState, setState, uid, useStore } from "@/lib/store";
import { useHydrated } from "@/hooks/use-hydrated";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { localClockContext } from "@/lib/clock";
import { usePublishAssistantState } from "@/hooks/use-assistant-state";

export const Route = createFileRoute("/chat/$threadId")({
  head: () => ({
    meta: [
      { title: "DEKAI – Conversation" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "description", content: "A conversation with DEKAI, your AI desktop assistant." },
      { property: "og:title", content: "DEKAI – Conversation" },
      { property: "og:description", content: "A conversation with DEKAI, your AI desktop assistant." },
    ],
  }),
  component: ChatPage,
});

function ChatPage() {
  const { threadId } = Route.useParams();
  const hydrated = useHydrated();
  const threads = useStore((s) => s.threads);
  const navigate = useNavigate();

  const newThread = () => {
    const id = uid();
    setState((s) => ({ threads: [{ id, title: "New conversation", updatedAt: Date.now(), messages: [] }, ...s.threads] }));
    navigate({ to: "/chat/$threadId", params: { threadId: id } });
  };
  const del = (id: string) => {
    setState((s) => ({ threads: s.threads.filter((t) => t.id !== id) }));
    if (id === threadId) navigate({ to: "/chat" });
  };

  return (
    <div className="flex h-full">
      <div className="hidden w-64 shrink-0 flex-col border-r border-border lg:flex">
        <button onClick={newThread} className="m-3 flex items-center justify-center gap-2 rounded-lg border border-border py-2 text-sm hover:bg-accent">
          <Plus className="h-4 w-4" /> New conversation
        </button>
        <div className="flex-1 space-y-1 overflow-y-auto px-2 pb-3">
          {[...threads].sort((a, b) => b.updatedAt - a.updatedAt).map((t) => (
            <div key={t.id} className={cn("group flex items-center rounded-lg text-sm", t.id === threadId ? "bg-accent" : "hover:bg-accent/50")}>
              <Link to="/chat/$threadId" params={{ threadId: t.id }} className="flex-1 truncate px-3 py-2">{t.title}</Link>
              <button aria-label="Delete conversation" onClick={() => del(t.id)} className="px-2 text-muted-foreground opacity-0 hover:text-destructive group-hover:opacity-100">
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>
      {hydrated && <ChatWindow key={threadId} threadId={threadId} />}
    </div>
  );
}

const textOf = (m: UIMessage) => m.parts.map((p) => (p.type === "text" ? p.text : "")).join("");

function ChatWindow({ threadId }: { threadId: string }) {
  const initial = getState().threads.find((t) => t.id === threadId);
  const voiceOn = useStore((s) => s.settings.voiceEnabled);
  const [input, setInput] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const voice = useVoice((t) => send(t), setInput);
  const handsFree = useHandsFree(() => {}); // Native wake commands are handled only in compact mode.

  const { messages, sendMessage, setMessages, status, stop, error } = useChat({
    id: threadId,
    messages: initial?.messages ?? [],
    transport: new DefaultChatTransport({
      api: "/api/chat",
      // Send the local clock and timezone with every request so the AI resolves
      // "today", "tomorrow" and "tonight" against the user's Windows time.
      fetch: (url, init) => {
        const body = JSON.parse(String(init?.body ?? "{}"));
        Object.assign(body, localClockContext());
        return fetch(url, { ...init, body: JSON.stringify(body) });
      },
    }),
    onFinish: ({ message }) => voice.speak(textOf(message)),
  });

  useEffect(() => {
    if (!getState().threads.find((t) => t.id === threadId)) {
      setState((s) => ({ threads: [{ id: threadId, title: "New conversation", updatedAt: Date.now(), messages: [] }, ...s.threads] }));
    }
  }, [threadId]);

  useEffect(() => {
    if (status === "streaming" || status === "submitted" || messages.length === 0) return;
    setState((s) => ({
      threads: s.threads.map((t) => t.id === threadId ? {
        ...t, messages, updatedAt: Date.now(),
        title: t.title === "New conversation" && messages[0] ? textOf(messages[0]).slice(0, 40) || t.title : t.title,
      } : t),
    }));
  }, [messages, status, threadId]);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, status]);
  useEffect(() => { if (status === "ready") inputRef.current?.focus(); }, [status]);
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

  const orbState: OrbState = voice.error ? "error" : voice.listening ? "listening" : voice.processing || status === "submitted" || status === "streaming" ? "thinking" : voice.speaking ? "speaking" : "idle";
  usePublishAssistantState(orbState);
  const busy = status === "submitted" || status === "streaming";
  const voiceBusy = voice.listening || voice.processing || voice.state === "permission";
  const micLabel = voice.listening ? "Stop recording" : voice.processing ? "Processing voice" : voice.state === "permission" ? "Waiting for microphone permission" : "Speak";

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-3xl px-4 py-6">
          <div className="flex flex-col items-center py-6">
            <Orb state={orbState} size={messages.length ? 96 : 180} className="transition-all" />
            <p role="status" aria-live="polite" className="mt-3 text-sm text-muted-foreground">
              {voice.listening ? (voice.interim ? voice.interim : "Recording…") : voice.processing ? "Transcribing…" : voice.state === "permission" ? "Waiting for microphone permission…" : orbState === "thinking" ? "Thinking…" : orbState === "speaking" ? "Speaking…" : voice.state === "success" ? "Voice received" : messages.length ? "" : "Ask me anything, or tap the mic"}
            </p>
            {handsFree.enabled && (
              <p className={cn("mt-2 flex items-center gap-1.5 rounded-full border border-border px-3 py-1 text-xs", handsFree.status === "error" ? "text-destructive" : "text-success")}>
                <Ear className="h-3.5 w-3.5" />
                {handsFree.error ?? (handsFree.status === "armed" ? "Microphone listening locally" : handsFree.status === "starting" ? "Starting local listener…" : "Wake microphone paused")}
              </p>
            )}
          </div>
          <div className="space-y-5">
            {messages.map((m) => (
              <div key={m.id} className={cn("flex", m.role === "user" && "justify-end")}>
                <div className={cn("max-w-[85%] whitespace-pre-wrap text-sm leading-relaxed", m.role === "user" ? "rounded-2xl rounded-br-sm bg-brand px-4 py-2.5 text-primary-foreground" : "text-foreground")}>
                  {m.parts.map((p, i) => (p.type === "text" ? <span key={i}>{p.text}</span> : null))}
                </div>
              </div>
            ))}
            {status === "submitted" && <div className="flex gap-1 text-primary"><Dot /><Dot d="150ms" /><Dot d="300ms" /></div>}
            {(error || voice.error) && <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">{voice.error ?? error?.message}</p>}
            <div ref={endRef} />
          </div>
        </div>
      </div>

      <div className="border-t border-border p-4">
        <form onSubmit={(e) => { e.preventDefault(); send(input); }} className="glass mx-auto flex max-w-3xl items-end gap-2 rounded-2xl p-2">
          <Button variant="ghost" size="icon" type="button" aria-label={micLabel} title={voice.supported ? micLabel : "Microphone recording is unavailable"} onClick={voice.listening ? voice.stop : () => voice.listen({ submit: false })} disabled={!voice.supported || voice.processing || voice.state === "permission" || busy}
            className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-xl transition disabled:opacity-40", voice.listening ? "bg-brand text-primary-foreground" : "hover:bg-accent")}>
            {voice.processing || voice.state === "permission" ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" /> : voice.listening ? <MicOff className="h-4 w-4" /> : voice.state === "success" ? <Check className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </Button>
          {voice.speaking && <Button type="button" variant="ghost" size="icon" aria-label="Stop speaking" onClick={voice.hush}><Square className="h-4 w-4" /></Button>}
          <textarea ref={inputRef} autoFocus rows={1} value={input} disabled={voiceBusy} onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(input); } }}
            placeholder="Message DEKAI…  (try “open calculator”)" className="max-h-40 min-h-10 flex-1 resize-none bg-transparent px-2 py-2.5 text-sm outline-none placeholder:text-muted-foreground" />
          <button type="button" aria-label={voiceOn ? "Mute voice replies" : "Enable voice replies"} onClick={() => { voice.hush(); setState((s) => ({ settings: { ...s.settings, voiceEnabled: !s.settings.voiceEnabled } })); }}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-muted-foreground hover:bg-accent">
            {voiceOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>
          {busy ? (
            <button type="button" aria-label="Stop" onClick={stop} className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-secondary"><Square className="h-4 w-4" /></button>
          ) : (
            <button type="submit" aria-label="Send" disabled={!input.trim() || voiceBusy} className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand text-primary-foreground disabled:opacity-40"><Send className="h-4 w-4" /></button>
          )}
        </form>
      </div>
    </div>
  );
}

const Dot = ({ d = "0ms" }: { d?: string }) => <span className="h-2 w-2 animate-bounce rounded-full bg-current" style={{ animationDelay: d }} />;
