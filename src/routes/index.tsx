import { createFileRoute, Link } from "@tanstack/react-router";
import { Bell, CalendarDays, CheckSquare, Clock, Mic, MonitorCog } from "lucide-react";
import { Orb } from "@/components/Orb";
import { useStore } from "@/lib/store";
import { useHydrated } from "@/hooks/use-hydrated";
import { formatLocalTime, formatLocalDateTime, useLocalClock } from "@/lib/clock";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "DEKAI – Dashboard" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "description", content: "Your DEKAI AI desktop assistant: chat, voice, reminders and tasks at a glance." },
      { property: "og:title", content: "DEKAI – AI Desktop Assistant" },
      { property: "og:description", content: "Chat, voice, reminders and Windows app control in one assistant." },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const h = useHydrated();
  const name = useStore((s) => s.settings.name);
  const reminders = useStore((s) => s.reminders);
  const tasks = useStore((s) => s.tasks);
  const notices = useStore((s) => s.notices);
  const timeFormat = useStore((s) => s.settings.timeFormat);
  const now = useLocalClock();
  const upcoming = reminders.filter((r) => !r.done).sort((a, b) => a.due - b.due).slice(0, 4);
  const open = tasks.filter((t) => !t.done);
  const events = useStore((s) => s.events);
  const todayEvents = events.filter((e) => now && new Date(e.start).toDateString() === now.toDateString()).sort((a, b) => a.start - b.start).slice(0, 4);
  const hour = h && now ? now.getHours() : 12;
  const greet = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  return (
    <div className="mx-auto max-w-6xl p-6 md:p-10">
      <section className="glass flex flex-col items-center gap-6 rounded-2xl p-8 md:flex-row md:p-10">
        <Orb size={150} />
        <div className="flex-1 text-center md:text-left">
          {now && <p role="status" className="mb-2 text-sm text-muted-foreground">{now.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric", year: "numeric" })} · {formatLocalTime(now, timeFormat)}</p>}
          <h1 className="text-3xl font-bold md:text-4xl">
            {greet}{name ? `, ${name}` : ""}. <span className="text-brand">How can I help?</span>
          </h1>
          <p className="mt-2 text-muted-foreground">Try “open notepad”, “remind me in 10 minutes to stretch” or just ask anything.</p>
          <div className="mt-5 flex flex-wrap justify-center gap-3 md:justify-start">
            <Link to="/chat" className="inline-flex items-center gap-2 rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-glow transition hover:opacity-90">
              <Mic className="h-4 w-4" /> Talk to DEKAI
            </Link>
            <Link to="/apps" className="inline-flex items-center gap-2 rounded-lg border border-border px-5 py-2.5 text-sm font-medium hover:bg-accent">
              <MonitorCog className="h-4 w-4" /> Open an app
            </Link>
          </div>
        </div>
      </section>

      <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Card title="Upcoming reminders" icon={Clock} to="/reminders">
          {upcoming.length === 0 ? <Empty>No reminders scheduled</Empty> : upcoming.map((r) => (
            <Row key={r.id} left={r.text} right={formatLocalDateTime(r.due, timeFormat)} />
          ))}
        </Card>
        <Card title="Today's events" icon={CalendarDays} to="/calendar">
          {todayEvents.length === 0 ? <Empty>Nothing on today</Empty> : todayEvents.map((e) => (
            <Row key={e.id} left={e.title} right={formatLocalTime(e.start, timeFormat)} />
          ))}
        </Card>
        <Card title={`Open tasks (${open.length})`} icon={CheckSquare} to="/tasks">
          {open.length === 0 ? <Empty>All clear</Empty> : open.slice(0, 4).map((t) => <Row key={t.id} left={t.text} />)}
        </Card>
        <Card title="Recent notifications" icon={Bell} to="/notifications">
          {notices.length === 0 ? <Empty>Nothing yet</Empty> : notices.slice(0, 4).map((n) => (
            <Row key={n.id} left={n.body} right={formatLocalTime(n.at, timeFormat)} />
          ))}
        </Card>
      </div>
    </div>
  );
}

function Card({ title, icon: Icon, to, children }: { title: string; icon: typeof Clock; to: "/reminders" | "/tasks" | "/notifications" | "/calendar"; children: React.ReactNode }) {
  return (
    <Link to={to} className="glass block rounded-xl p-5 transition hover:border-primary/40">
      <div className="mb-3 flex items-center gap-2 text-sm font-semibold"><Icon className="h-4 w-4 text-primary" />{title}</div>
      <div className="space-y-2">{children}</div>
    </Link>
  );
}
const Row = ({ left, right }: { left: string; right?: string }) => (
  <div className="flex justify-between gap-3 text-sm"><span className="truncate">{left}</span>{right && <span className="shrink-0 text-muted-foreground">{right}</span>}</div>
);
const Empty = ({ children }: { children: React.ReactNode }) => <p className="text-sm text-muted-foreground">{children}</p>;
