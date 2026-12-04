import { cn } from "@/lib/utils";

export type OrbState = "idle" | "listening" | "thinking" | "speaking" | "error";

export function Orb({ state = "idle", size = 160, className }: { state?: OrbState; size?: number; className?: string }) {
  return (
    <div className={cn("relative grid place-items-center", className)} style={{ width: size, height: size }}>
      {state === "listening" && <span className="orb-ring absolute inset-0 rounded-full" />}
      <div data-state={state} className="orb rounded-full" style={{ width: size * 0.78, height: size * 0.78 }} />
    </div>
  );
}
