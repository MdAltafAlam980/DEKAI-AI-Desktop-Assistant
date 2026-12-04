import { useEffect } from "react";
import { getBridge } from "@/lib/bridge";
import { useStore } from "@/lib/store";

/** A single full-window owner keeps the native listener alive across navigation. */
export function DesktopWakeController({ owner }: { owner: boolean }) {
  const enabled = useStore((s) => s.settings.handsFree);
  useEffect(() => {
    if (!owner) return;
    void getBridge()?.setWakeListening(enabled);
  }, [enabled, owner]);
  return null;
}