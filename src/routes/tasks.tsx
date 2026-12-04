import { createFileRoute } from "@tanstack/react-router";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import { setState, uid, useStore } from "@/lib/store";
import { useHydrated } from "@/hooks/use-hydrated";

export const Route = createFileRoute("/tasks")({
  head: () => ({
    meta: [
      { title: "DEKAI – Tasks" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "description", content: "Manage your to-dos with DEKAI." },
      { property: "og:title", content: "DEKAI – Tasks" },
      { property: "og:description", content: "Manage your to-dos with DEKAI." },
    ],
  }),
  component: Tasks,
});

function Tasks() {
  const h = useHydrated();
  const tasks = useStore((s) => s.tasks);
  const [text, setText] = useState("");
  const add = () => {
    if (!text.trim()) return;
    setState((s) => ({ tasks: [{ id: uid(), text: text.trim(), done: false, createdAt: Date.now() }, ...s.tasks] }));
    setText("");
  };
  const sorted = [...tasks].sort((a, b) => Number(a.done) - Number(b.done) || b.createdAt - a.createdAt);
  return (
    <div className="mx-auto max-w-3xl p-6 md:p-10">
      <PageHeader title="Tasks" subtitle="You can also say “add task buy groceries” to the assistant.">
        {h && tasks.some((t) => t.done) && (
          <button onClick={() => setState((s) => ({ tasks: s.tasks.filter((t) => !t.done) }))} className="text-sm text-muted-foreground hover:text-foreground">Clear completed</button>
        )}
      </PageHeader>
      <form onSubmit={(e) => { e.preventDefault(); add(); }} className="glass flex gap-2 rounded-xl p-2">
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="New task…" className="flex-1 bg-transparent px-3 text-sm outline-none placeholder:text-muted-foreground" />
        <button className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-primary-foreground">Add</button>
      </form>
      <div className="mt-6 space-y-2">
        {h && sorted.length === 0 && <p className="text-sm text-muted-foreground">No tasks yet.</p>}
        {h && sorted.map((t) => (
          <div key={t.id} className="glass flex items-center gap-3 rounded-xl p-3">
            <input type="checkbox" checked={t.done} onChange={() => setState((s) => ({ tasks: s.tasks.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)) }))} className="h-4 w-4 accent-primary" />
            <span className={`flex-1 text-sm ${t.done ? "text-muted-foreground line-through" : ""}`}>{t.text}</span>
            <button aria-label="Delete" onClick={() => setState((s) => ({ tasks: s.tasks.filter((x) => x.id !== t.id) }))} className="p-1 text-muted-foreground hover:text-destructive"><Trash2 className="h-4 w-4" /></button>
          </div>
        ))}
      </div>
    </div>
  );
}
