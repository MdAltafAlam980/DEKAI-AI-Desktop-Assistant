import { createFileRoute } from "@tanstack/react-router";
import { AppWindow, File, Folder, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { DesktopOnly } from "@/components/DesktopOnly";
import { PageHeader } from "@/components/PageHeader";
import { getBridge, type InstalledApp } from "@/lib/bridge";
import { useHydrated } from "@/hooks/use-hydrated";

export const Route = createFileRoute("/apps")({
  head: () => ({
    meta: [
      { title: "DEKAI – Apps & Files" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "description", content: "Launch Windows apps and open files and folders with DEKAI." },
      { property: "og:title", content: "DEKAI – Apps & Files" },
      { property: "og:description", content: "Launch Windows apps and open files and folders with DEKAI." },
    ],
  }),
  component: Apps,
});

const QUICK = ["Chrome", "Notepad", "Calculator", "VS Code", "File Explorer", "Paint", "Settings", "Task Manager"];

function Apps() {
  const h = useHydrated();
  const bridge = h ? getBridge() : null;
  const [q, setQ] = useState("");
  const [apps, setApps] = useState<InstalledApp[]>([]);

  useEffect(() => {
    if (!bridge) return;
    const t = setTimeout(() => bridge.listApps(q).then(setApps), 200);
    return () => clearTimeout(t);
  }, [bridge, q]);

  const launch = async (name: string) => {
    if (!bridge) return;
    const r = await bridge.launchApp(name);
    r.ok ? toast.success(`Opening ${name}`) : toast.error(r.error ?? "Couldn't open app");
  };
  const pick = async (kind: "file" | "folder") => {
    if (!bridge) return;
    const p = await bridge.pickPath(kind);
    if (p) { const r = await bridge.openPath(p); if (!r.ok) toast.error(r.error ?? "Couldn't open"); }
  };

  return (
    <div className="mx-auto max-w-4xl p-6 md:p-10">
      <PageHeader title="Apps & Files" subtitle="Launch installed Windows apps and open files or folders." />
      {h && !bridge && <div className="mb-6"><DesktopOnly feature="App control" /></div>}
      <fieldset disabled={!bridge} className="space-y-8 disabled:opacity-50">
        <section>
          <h2 className="mb-3 text-sm font-semibold text-muted-foreground">Quick launch</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {QUICK.map((a) => (
              <button key={a} onClick={() => launch(a)} className="glass flex items-center gap-2 rounded-xl p-4 text-sm font-medium transition hover:border-primary/50">
                <AppWindow className="h-4 w-4 text-primary" /> {a}
              </button>
            ))}
          </div>
        </section>
        <section className="flex gap-3">
          <button onClick={() => pick("file")} className="glass flex items-center gap-2 rounded-xl px-4 py-3 text-sm"><File className="h-4 w-4" /> Open a file…</button>
          <button onClick={() => pick("folder")} className="glass flex items-center gap-2 rounded-xl px-4 py-3 text-sm"><Folder className="h-4 w-4" /> Open a folder…</button>
        </section>
        <section>
          <h2 className="mb-3 text-sm font-semibold text-muted-foreground">Installed applications</h2>
          <div className="glass mb-3 flex items-center gap-2 rounded-xl px-3">
            <Search className="h-4 w-4 text-muted-foreground" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search installed apps…" className="flex-1 bg-transparent py-2.5 text-sm outline-none" />
          </div>
          <div className="max-h-96 space-y-1 overflow-y-auto">
            {apps.map((a) => (
              <button key={a.path} onClick={() => launch(a.path)} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-accent">
                <AppWindow className="h-4 w-4 text-muted-foreground" /> {a.name}
              </button>
            ))}
            {bridge && apps.length === 0 && <p className="px-3 text-sm text-muted-foreground">No matching apps.</p>}
          </div>
        </section>
      </fieldset>
    </div>
  );
}
