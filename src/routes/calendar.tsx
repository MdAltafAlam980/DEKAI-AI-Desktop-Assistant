import { createFileRoute } from "@tanstack/react-router";
import { addDays, addMonths, endOfMonth, endOfWeek, format, isSameDay, isSameMonth, isToday, startOfMonth, startOfWeek } from "date-fns";
import { CalendarDays, ChevronLeft, ChevronRight, Pencil, Trash2, Check, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/PageHeader";
import { parseEvent } from "@/lib/parse-event";
import { setState, uid, useStore, type CalEvent } from "@/lib/store";
import { useHydrated } from "@/hooks/use-hydrated";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { formatLocalTime } from "@/lib/clock";

export const Route = createFileRoute("/calendar")({
  head: () => ({
    meta: [
      { title: "DEKAI – Calendar" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "description", content: "Manage calendar events with natural language." },
      { property: "og:title", content: "DEKAI – Calendar" },
      { property: "og:description", content: "Manage calendar events with natural language." },
    ],
  }),
  component: CalendarPage,
});

const toDateInput = (ms: number) => format(ms, "yyyy-MM-dd");
const toTimeInput = (ms: number) => format(ms, "HH:mm");

function CalendarPage() {
  const h = useHydrated();
  const events = useStore((s) => s.events);
  const timeFormat = useStore((s) => s.settings.timeFormat);
  const [view, setView] = useState<"day" | "week" | "month">("month");
  const [cursor, setCursor] = useState(() => new Date());
  const [selected, setSelected] = useState(() => new Date());
  const [nl, setNl] = useState("");
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(() => toDateInput(Date.now()));
  const [time, setTime] = useState("09:00");
  const [endTime, setEndTime] = useState("");
  const [notes, setNotes] = useState("");
  const [eventNotify, setEventNotify] = useState(false);
  const [editing, setEditing] = useState<CalEvent | null>(null);

  const monthStart = startOfMonth(cursor);
  const gridStart = view === "day" ? selected : view === "week" ? startOfWeek(cursor) : startOfWeek(monthStart);
  const gridEnd = view === "day" ? selected : view === "week" ? endOfWeek(cursor) : endOfWeek(endOfMonth(monthStart));
  const days: Date[] = [];
  for (let d = gridStart; d <= gridEnd; d = addDays(d, 1)) days.push(d);

  const dayEvents = events.filter((e) => isSameDay(e.start, selected)).sort((a, b) => a.start - b.start);
  const hasEvent = (d: Date) => events.some((e) => isSameDay(e.start, d));

  const addNL = () => {
    const p = parseEvent(nl);
    if (!p) { toast.error("Add a date or time, e.g. “tomorrow at 3 pm” or “November 10”."); return; }
    setState((s) => ({ events: [...s.events, { id: uid(), title: p.title, start: p.start, end: p.end, notes: "" }] }));
    setNl("");
    setSelected(new Date(p.start));
    setCursor(new Date(p.start));
    toast.success(`Added "${p.title}" on ${format(p.start, "EEE, MMM d 'at' h:mm a")}`);
  };

  const addManual = () => {
    if (!title.trim()) { toast.error("Give the event a title."); return; }
    const start = new Date(`${date}T${time || "09:00"}`);
    if (Number.isNaN(start.getTime())) { toast.error("Pick a valid date and time."); return; }
    const end = endTime ? new Date(`${date}T${endTime}`).getTime() : null;
    if (end !== null && (!Number.isFinite(end) || end <= start.getTime())) { toast.error("End time must be after start time."); return; }
    setState((s) => ({ events: [...s.events, { id: uid(), title: title.trim(), start: start.getTime(), end, notes, notify: eventNotify }] }));
    setSelected(start); setCursor(start);
    setTitle("");
    toast.success("Event added.");
  };

  const save = (e: CalEvent) => {
    if (!e.title.trim() || (e.end !== null && e.end <= e.start)) { toast.error("Enter a title and an end after the start."); return; }
    setState((s) => ({ events: s.events.map((x) => (x.id === e.id ? e : x)) })); setEditing(null);
  };
  const move = (amount: number) => {
    const next = view === "month" ? addMonths(cursor, amount) : addDays(view === "day" ? selected : cursor, amount * (view === "week" ? 7 : 1));
    setCursor(next); setSelected(next);
  };

  return (
    <div className="mx-auto max-w-4xl p-6 md:p-10">
      <PageHeader title="Calendar" subtitle="Events are stored on this device and shared across all DEKAI windows." />

      <form onSubmit={(e) => { e.preventDefault(); addNL(); }} className="glass flex gap-2 rounded-xl p-2">
        <input value={nl} onChange={(e) => setNl(e.target.value)} placeholder="e.g. schedule a meeting tomorrow at 3 pm" className="flex-1 bg-transparent px-3 text-sm outline-none placeholder:text-muted-foreground" />
        <button className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-primary-foreground">Add</button>
      </form>
      <div className="mt-2 flex flex-wrap gap-2">
        {["mark November 10 as my assignment deadline", "dentist appointment on Friday at 9am", "team sync next Monday at 10"].map((s) => (
          <button key={s} onClick={() => setNl(s)} className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground hover:bg-accent">{s}</button>
        ))}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-[1fr_320px]">
        <section className="glass rounded-xl p-4">
          <div className="mb-3 flex gap-1" role="group" aria-label="Calendar view">
            {(["day", "week", "month"] as const).map((mode) => <Button key={mode} variant={view === mode ? "secondary" : "ghost"} size="sm" aria-pressed={view === mode} onClick={() => { setView(mode); setCursor(selected); }}>{mode[0]?.toUpperCase()}{mode.slice(1)}</Button>)}
          </div>
          <div className="mb-3 flex items-center justify-between">
            <Button variant="ghost" size="icon" aria-label="Previous period" onClick={() => move(-1)}><ChevronLeft className="h-4 w-4" /></Button>
            <h2 className="text-sm font-semibold">{format(cursor, "MMMM yyyy")}</h2>
            <Button variant="ghost" size="icon" aria-label="Next period" onClick={() => move(1)}><ChevronRight className="h-4 w-4" /></Button>
          </div>
          {view !== "day" && <div className="grid grid-cols-7 gap-1 text-center text-xs text-muted-foreground">
            {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => <div key={d} className="py-1">{d}</div>)}
          </div>}
          <div className={cn("grid gap-1", view === "day" ? "grid-cols-1" : "grid-cols-7")}>
            {days.map((d) => (
              <button
                key={d.toISOString()}
                onClick={() => setSelected(d)}
                className={cn(
                  "relative min-w-0 rounded-lg py-2 text-sm transition hover:bg-accent",
                  !isSameMonth(d, monthStart) && "text-muted-foreground/40",
                  isSameDay(d, selected) && "bg-accent ring-1 ring-primary",
                  isToday(d) && "font-bold text-primary",
                )}
              >
                {format(d, "d")}
                {view !== "month" && <div className="mt-2 space-y-1 px-1 text-left text-[10px]">
                  {events.filter((e) => isSameDay(e.start, d)).sort((a, b) => a.start - b.start).map((e) => <div key={e.id} className="overflow-hidden break-words border-l-2 border-primary pl-1">{formatLocalTime(e.start, timeFormat)}<br />{e.title}</div>)}
                </div>}
                {h && hasEvent(d) && <span className="absolute bottom-1 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-primary" />}
              </button>
            ))}
          </div>
        </section>

        <section className="space-y-3">
          <div className="glass rounded-xl p-4">
            <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold"><CalendarDays className="h-4 w-4 text-primary" /> {format(selected, "EEEE, MMM d")}</h3>
            {h && dayEvents.length === 0 && <p className="text-xs text-muted-foreground">No events this day.</p>}
            <div className="space-y-2">
              {h && dayEvents.map((e) => editing?.id === e.id ? (
                <div key={e.id} className="space-y-2 rounded-lg border border-border p-2">
                  <input value={editing.title} onChange={(ev) => setEditing({ ...editing, title: ev.target.value })} className="w-full rounded-md border border-input bg-transparent px-2 py-1 text-sm" />
                  <div className="flex gap-2">
                    <input type="date" value={toDateInput(editing.start)} onChange={(ev) => { const t = format(editing.start, "HH:mm"); const nd = new Date(`${ev.target.value}T${t}`); if (!Number.isNaN(nd.getTime())) setEditing({ ...editing, start: nd.getTime() }); }} className="rounded-md border border-input bg-transparent px-2 py-1 text-xs" />
                    <input type="time" value={toTimeInput(editing.start)} onChange={(ev) => { const d = format(editing.start, "yyyy-MM-dd"); const nd = new Date(`${d}T${ev.target.value}`); if (!Number.isNaN(nd.getTime())) setEditing({ ...editing, start: nd.getTime() }); }} className="rounded-md border border-input bg-transparent px-2 py-1 text-xs" />
                  </div>
                  <input aria-label="Event end time" type="time" value={editing.end ? toTimeInput(editing.end) : ""} onChange={(ev) => setEditing({ ...editing, end: ev.target.value ? new Date(`${toDateInput(editing.start)}T${ev.target.value}`).getTime() : null })} className="w-full rounded-md border border-input bg-transparent px-2 py-1 text-xs" />
                  <textarea aria-label="Event description" value={editing.notes} onChange={(ev) => setEditing({ ...editing, notes: ev.target.value })} className="w-full rounded-md border border-input bg-transparent px-2 py-1 text-xs" />
                  <label className="flex items-center justify-between text-xs">Event notification<Switch checked={!!editing.notify} onCheckedChange={(value) => setEditing({ ...editing, notify: value })} /></label>
                  <div className="flex gap-1">
                    <button aria-label="Save" onClick={() => save(editing)} className="p-1.5 text-success"><Check className="h-4 w-4" /></button>
                    <button aria-label="Cancel" onClick={() => setEditing(null)} className="p-1.5 text-muted-foreground"><X className="h-4 w-4" /></button>
                  </div>
                </div>
              ) : (
                <div key={e.id} className="flex items-center gap-2 rounded-lg border border-border px-2 py-1.5">
                  <div className="flex-1">
                    <p className="text-sm">{e.title}</p>
                    <p className="text-xs text-muted-foreground">{formatLocalTime(e.start, timeFormat)}{e.end ? ` – ${formatLocalTime(e.end, timeFormat)}` : ""}</p>
                    {e.notes && <p className="break-words text-xs text-muted-foreground">{e.notes}</p>}
                  </div>
                  <button aria-label="Edit" onClick={() => setEditing(e)} className="p-1.5 text-muted-foreground hover:text-foreground"><Pencil className="h-3.5 w-3.5" /></button>
                  <button aria-label="Delete" onClick={() => setState((s) => ({ events: s.events.filter((x) => x.id !== e.id) }))} className="p-1.5 text-muted-foreground hover:text-destructive"><Trash2 className="h-3.5 w-3.5" /></button>
                </div>
              ))}
            </div>
          </div>

          <div className="glass space-y-2 rounded-xl p-4">
            <h3 className="text-sm font-semibold">Add manually</h3>
            <input aria-label="Event title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Event title" className="w-full rounded-md border border-input bg-transparent px-2 py-1.5 text-sm" />
            <div className="flex gap-2">
              <input aria-label="Event date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className="min-w-0 flex-1 rounded-md border border-input bg-transparent px-2 py-1.5 text-xs" />
              <input aria-label="Event start time" type="time" value={time} onChange={(e) => setTime(e.target.value)} className="min-w-0 rounded-md border border-input bg-transparent px-2 py-1.5 text-xs" />
            </div>
            <label className="flex items-center justify-between text-xs">End time<input aria-label="New event end time" type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} className="rounded-md border border-input bg-transparent px-2 py-1.5 text-xs" /></label>
            <textarea aria-label="New event description" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Description" className="w-full rounded-md border border-input bg-transparent px-2 py-1.5 text-sm" />
            <label className="flex items-center justify-between text-xs">Event notification<Switch checked={eventNotify} onCheckedChange={setEventNotify} /></label>
            <Button variant="outline" onClick={addManual} className="w-full">Add event</Button>
          </div>
        </section>
      </div>
    </div>
  );
}
