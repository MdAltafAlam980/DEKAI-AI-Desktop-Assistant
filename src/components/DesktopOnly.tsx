import { MonitorDown } from "lucide-react";

export function DesktopOnly({ feature }: { feature: string }) {
  return (
    <div className="glass flex items-start gap-3 rounded-xl p-4 text-sm">
      <MonitorDown className="mt-0.5 h-5 w-5 shrink-0 text-violet" />
      <div>
        <p className="font-medium">{feature} needs the DEKAI desktop app</p>
        <p className="text-muted-foreground">You're in the browser. Install DEKAI for Windows to control apps, use the tray and Ctrl + Space.</p>
      </div>
    </div>
  );
}
