import { createFileRoute } from "@tanstack/react-router";
import { Check, Pencil, Repeat, Trash2, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/PageHeader";
import { parseReminder } from "@/lib/parse-reminder";
import { setState, uid, useStore, type Recurrence, type Reminder } from "@/lib/store";
import { useHydrated } from "@/hooks/use-hydrated";
import { formatLocalDateTime } from "@/lib/clock";
import { getBridge } from "@/lib/bridge";

export const Route = createFileRoute("/reminders")({
  head: () => ({
    meta: [
      { title: "DEKAI – Reminders" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "description", content: "Create reminders, alarms and timers in plain language." },
      { property: "og:title", content: "DEKAI – Reminders" },
      { property: "og:description", content: "Create reminders, alarms and timers in plain language." },
    ],
  }),
  component: Reminders,
});

const toLocalInput = (ms: number) => { const d = new Date(ms); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };

function Reminders() {
  const h = useHydrated();
  const reminders = useStore((s) => s.reminders);
  const timeFormat = useStore((s) => s.settings.timeFormat);
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<Reminder | null>(null);

  const add = () => {
    const p = parseReminder(q);
    if (!p) { toast.error("Add a time, e.g. “in 15 minutes” or “at 6pm”."); return; }
    setState((s) => ({ reminders: [...s.reminders, { id: uid(), ...p, done: false }] }));
    setQ("");
    toast.success(`Reminder saved for ${formatLocalDateTime(p.due, timeFormat)}`);
  };
  const save = async (r: Reminder) => {
    if (r.windowsScheduled) {
      const result = await getBridge()?.scheduleWindowsAlarm(r);
      if (!result?.ok) { toast.error(result?.error ?? "Windows scheduling is unavailable."); return; }
    }
    setState((s) => ({ reminders: s.reminders.map((x) => (x.id === r.id ? r : x)) })); setEditing(null);
  };
  const remove = async (r: Reminder) => {
    if (r.windowsScheduled) {
      const result = await getBridge()?.cancelWindowsAlarm(r.id);
      if (!result?.ok) { toast.error(result?.error ?? "Windows cancellation is unavailable."); return; }
    }
    setState((s) => ({ reminders: s.reminders.filter((x) => x.id !== r.id) }));
  };
  const sorted = [...reminders].sort((a, b) => Number(a.done) - Number(b.done) || a.due - b.due);

  return (
    <div className="mx-auto max-w-3xl p-6 md:p-10">
      <PageHeader title="Reminders" subtitle="Alarms, timers and recurring reminders with desktop notifications." />
      <form onSubmit={(e) => { e.preventDefault(); add(); }} className="glass flex gap-2 rounded-xl p-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. every day at 9pm take medicine" className="flex-1 bg-transparent px-3 text-sm outline-none placeholder:text-muted-foreground" />
        <button className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-primary-foreground">Add</button>
      </form>
      <div className="mt-2 flex flex-wrap gap-2">
        {["timer 5 minutes", "in 30 minutes stand up", "at 7am wake up", "every week at 10am team sync"].map((s) => (
          <button key={s} onClick={() => setQ(s)} className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground hover:bg-accent">{s}</button>
        ))}
      </div>

      <div className="mt-6 space-y-2">
        {h && sorted.length === 0 && <p className="text-sm text-muted-foreground">No reminders yet.</p>}
        {h && sorted.map((r) => editing?.id === r.id ? (
          <div key={r.id} className="glass flex flex-wrap items-center gap-2 rounded-xl p-3">
            <input value={editing.text} onChange={(e) => setEditing({ ...editing, text: e.target.value })} className="min-w-40 flex-1 rounded-md border border-input bg-transparent px-2 py-1.5 text-sm" />
            <input type="datetime-local" value={toLocalInput(editing.due)} onChange={(e) => setEditing({ ...editing, due: new Date(e.target.value).getTime(), done: false })} className="rounded-md border border-input bg-transparent px-2 py-1.5 text-sm" />
            <select value={editing.recurrence} onChange={(e) => setEditing({ ...editing, recurrence: e.target.value as Recurrence })} className="rounded-md border border-input bg-card px-2 py-1.5 text-sm">
              <option value="none">Once</option><option value="daily">Daily</option><option value="weekly">Weekly</option>
            </select>
            <button aria-label="Save" onClick={() => save(editing)} className="p-2 text-success"><Check className="h-4 w-4" /></button>
            <button aria-label="Cancel" onClick={() => setEditing(null)} className="p-2 text-muted-foreground"><X className="h-4 w-4" /></button>
          </div>
        ) : (
          <div key={r.id} className={`glass flex items-center gap-3 rounded-xl p-3 ${r.done ? "opacity-50" : ""}`}>
            <div className="flex-1">
              <p className="text-sm font-medium">{r.text}</p>
              <p className="flex items-center gap-1 text-xs text-muted-foreground">
                {formatLocalDateTime(r.due, timeFormat)}
                {r.windowsScheduled && " · Windows Task Scheduler"}
                {r.recurrence !== "none" && <><Repeat className="ml-1 h-3 w-3" /> {r.recurrence}</>}
                {r.done && " · done"}
              </p>
            </div>
            <button aria-label="Edit" onClick={() => setEditing(r)} className="p-2 text-muted-foreground hover:text-foreground"><Pencil className="h-4 w-4" /></button>
            <button aria-label="Delete" onClick={() => remove(r)} className="p-2 text-muted-foreground hover:text-destructive"><Trash2 className="h-4 w-4" /></button>
          </div>
        ))}
      </div>
    </div>
  );
}
