import { useEffect, useState } from "react";
import { getBridge, type AssistantState } from "@/lib/bridge";

export function usePublishAssistantState(state: AssistantState) {
  useEffect(() => { void getBridge()?.setAssistantState(state); }, [state]);
  useEffect(() => () => { void getBridge()?.setAssistantState("idle"); }, []);
}
export function useAssistantState() {
  const [state, setState] = useState<AssistantState>("idle");
  useEffect(() => {
    const bridge = getBridge();
    let active = true;
    void bridge?.getAssistantState().then((value) => { if (active) setState(value); });
    const off = bridge?.onAssistantState(setState);
    return () => { active = false; off?.(); };
  }, []);
  return state;
}