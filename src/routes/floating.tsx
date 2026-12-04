import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { Orb } from "@/components/Orb";
import { getBridge } from "@/lib/bridge";
import { useStore } from "@/lib/store";
import { useAssistantState } from "@/hooks/use-assistant-state";
import { useHandsFree } from "@/hooks/use-hands-free";

export const Route = createFileRoute("/floating")({
  head: () => ({
    meta: [
      { title: "DEKAI – Floating Assistant" },
      { name: "description", content: "DEKAI floating desktop assistant." },
      { property: "og:title", content: "DEKAI – Floating Assistant" },
      { property: "og:description", content: "DEKAI floating desktop assistant." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: FloatingIcon,
});

/** The always-on-top floating DEKAI orb. Drag to move; click to open the compact assistant. */
function FloatingIcon() {
  const drag = useRef<{ offX: number; offY: number; moved: boolean } | null>(null);
  const handsFree = useStore((s) => s.settings.handsFree);
  const state = useAssistantState();
  const wake = useHandsFree(() => {});

  useEffect(() => {
    document.documentElement.classList.add("window-floating");
    return () => document.documentElement.classList.remove("window-floating");
  }, []);

  const onMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    const startX = e.screenX;
    const startY = e.screenY;
    drag.current = { offX: e.screenX - window.screenX, offY: e.screenY - window.screenY, moved: false };
    const move = (ev: MouseEvent) => {
      if (!drag.current) return;
      if (Math.abs(ev.screenX - startX) + Math.abs(ev.screenY - startY) > 5) drag.current.moved = true;
      if (drag.current.moved) getBridge()?.moveFloating(ev.screenX - drag.current.offX, ev.screenY - drag.current.offY);
    };
    const up = () => {
      const d = drag.current;
      drag.current = null;
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
      if (d && !d.moved) getBridge()?.openCompact();
    };
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
  };

  return (
    <div
      className="grid h-screen w-screen cursor-pointer select-none place-items-center"
      onMouseDown={onMouseDown}
      title={handsFree ? "DEKAI — click to talk, drag to move. Hands-free listening is on." : "DEKAI — click to talk, drag to move"}
    >
      <div className="relative">
        <Orb size={88} state={wake.status === "error" ? "error" : state} />
        {handsFree && wake.status === "armed" && <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full bg-success ring-2 ring-background" aria-label="Microphone listening locally" />}
      </div>
    </div>
  );
}
