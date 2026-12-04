import { Link } from "@tanstack/react-router";
import { Bell, Bot, CalendarDays, CheckSquare, Clock, LayoutGrid, MonitorCog, Settings } from "lucide-react";
import { useStore } from "@/lib/store";
import { useHydrated } from "@/hooks/use-hydrated";
import { getBridge } from "@/lib/bridge";

const nav = [
  { to: "/", label: "Dashboard", icon: LayoutGrid },
  { to: "/chat", label: "Assistant", icon: Bot },
  { to: "/reminders", label: "Reminders", icon: Clock },
  { to: "/calendar", label: "Calendar", icon: CalendarDays },
  { to: "/tasks", label: "Tasks", icon: CheckSquare },
  { to: "/apps", label: "Apps & Files", icon: MonitorCog },
  { to: "/notifications", label: "Notifications", icon: Bell },
  { to: "/settings", label: "Settings", icon: Settings },
] as const;

export function AppSidebar() {
  const unread = useStore((s) => s.notices.filter((n) => !n.read).length);
  const hydrated = useHydrated();
  const desktop = hydrated && !!getBridge();
  return (
    <aside className="flex w-16 shrink-0 flex-col border-r border-sidebar-border bg-sidebar md:w-56">
      <div className="flex items-center gap-2 px-4 py-5">
        <div className="orb h-8 w-8 shrink-0 rounded-full" />
        <span className="hidden font-display text-lg font-bold tracking-tight md:block">DEKAI</span>
      </div>
      <nav className="flex flex-1 flex-col gap-1 px-2">
        {nav.map(({ to, label, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            activeOptions={{ exact: to === "/" }}
            className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-sidebar-foreground/75 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground data-[status=active]:bg-sidebar-accent data-[status=active]:text-sidebar-accent-foreground"
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span className="hidden md:block">{label}</span>
            {to === "/notifications" && unread > 0 && (
              <span className="ml-auto hidden rounded-full bg-brand px-1.5 text-xs text-primary-foreground md:block">{unread}</span>
            )}
          </Link>
        ))}
      </nav>
      <div className="hidden px-4 py-4 text-xs text-muted-foreground md:block">
        <span className={desktop ? "text-success" : ""}>●</span> {desktop ? "Desktop connected" : "Browser mode"}
      </div>
    </aside>
  );
}
