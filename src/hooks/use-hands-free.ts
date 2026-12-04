import { useEffect, useRef, useState } from "react";
import { getBridge, type WakeStatus } from "@/lib/bridge";
import { useStore } from "@/lib/store";

/** Native detection only. No recording, network requests or browser simulation. */
export function useHandsFree(onWake: () => void) {
  const enabled = useStore((s) => s.settings.handsFree);
  const [status, setStatus] = useState<WakeStatus>({ state: "off" });
  const wakeRef = useRef(onWake);
  wakeRef.current = onWake;
  useEffect(() => {
    const bridge = getBridge();
    if (!enabled) { setStatus({ state: "off" }); return; }
    if (!bridge) { setStatus({ state: "error", error: "Local wake listening is available only in the desktop app after native setup." }); return; }
    let cancelled = false;
    void bridge.getWakeStatus().then((value) => { if (!cancelled) setStatus(value); });
    const offStatus = bridge.onWakeStatus(setStatus);
    const offWake = bridge.onWake(() => wakeRef.current());
    return () => { cancelled = true; offStatus(); offWake(); };
  }, [enabled]);
  return { enabled, status: status.state, error: status.error };
}