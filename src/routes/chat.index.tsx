import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { getState, setState, uid } from "@/lib/store";

export const Route = createFileRoute("/chat/")({
  head: () => ({
    meta: [
      { title: "DEKAI – Assistant" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "description", content: "Chat and talk with DEKAI, your AI desktop assistant." },
      { property: "og:title", content: "DEKAI – Assistant" },
      { property: "og:description", content: "Chat and talk with DEKAI, your AI desktop assistant." },
    ],
  }),
  component: ChatIndex,
});

function ChatIndex() {
  const navigate = useNavigate();
  useEffect(() => {
    const threads = getState().threads;
    let id = [...threads].sort((a, b) => b.updatedAt - a.updatedAt)[0]?.id;
    if (!id) {
      id = uid();
      const newId = id;
      setState((s) => ({ threads: [{ id: newId, title: "New conversation", updatedAt: Date.now(), messages: [] }, ...s.threads] }));
    }
    navigate({ to: "/chat/$threadId", params: { threadId: id }, replace: true });
  }, [navigate]);
  return null;
}
