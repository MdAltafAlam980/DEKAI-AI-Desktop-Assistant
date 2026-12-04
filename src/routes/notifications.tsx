import { createFileRoute } from "@tanstack/react-router";
import { Bell } from "lucide-react";
import { useEffect } from "react";
import { PageHeader } from "@/components/PageHeader";
import { setState, useStore } from "@/lib/store";
import { useHydrated } from "@/hooks/use-hydrated";
import { formatLocalDateTime } from "@/lib/clock";

export const Route = createFileRoute("/notifications")({
  head: () => ({
    meta: [
      { title: "DEKAI – Notifications" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "description", content: "All your DEKAI alerts and reminders in one place." },
      { property: "og:title", content: "DEKAI – Notifications" },
      { property: "og:description", content: "All your DEKAI alerts and reminders in one place." },
    ],
  }),
  component: Notifications,
});

function Notifications() {
  const h = useHydrated();
  const notices = useStore((s) => s.notices);
  const timeFormat = useStore((s) => s.settings.timeFormat);
  useEffect(() => {
    return () => setState((s) => ({ notices: s.notices.map((n) => ({ ...n, read: true })) }));
  }, []);
  return (
    <div className="mx-auto max-w-3xl p-6 md:p-10">
      <PageHeader title="Notification center" subtitle="Alerts from reminders, alarms and timers.">
        {h && notices.length > 0 && <button onClick={() => setState(() => ({ notices: [] }))} className="text-sm text-muted-foreground hover:text-foreground">Clear all</button>}
      </PageHeader>
      <div className="space-y-2">
        {h && notices.length === 0 && <p className="text-sm text-muted-foreground">No notifications yet.</p>}
        {h && notices.map((n) => (
          <div key={n.id} className="glass flex items-start gap-3 rounded-xl p-4">
            <Bell className={`mt-0.5 h-4 w-4 ${n.read ? "text-muted-foreground" : "text-primary"}`} />
            <div className="flex-1">
              <p className="text-sm font-medium">{n.title}</p>
              <p className="text-sm text-muted-foreground">{n.body}</p>
            </div>
            <span className="text-xs text-muted-foreground">{formatLocalDateTime(n.at, timeFormat)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
