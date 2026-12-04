import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { convertToModelMessages, streamText, type UIMessage } from "ai";

const MODEL = "google/gemini-3-flash-preview";

const SYSTEM = `You are DEKAI, a concise, friendly AI desktop assistant for Windows.
Keep answers short and useful; they may be read aloud. Use markdown sparingly.
The app itself handles commands like "open notepad", "remind me in 10 minutes ...", "add task ...",
"schedule a meeting tomorrow at 3 pm", "show my events", "what time is it", "search ...".
If the user asks for such an action in conversation, tell them the exact phrase to use.`;

export async function handleChat(request: Request) {
  const key = process.env['LOVABLE_API_KEY'];
  if (!key) return Response.json({ error: "AI is not configured." }, { status: 500 });
  const { messages, clientNow, timeZone } = (await request.json()) as { messages: UIMessage[]; clientNow?: string; timeZone?: string };
  // The client sends its local clock so "today", "tomorrow" and "tonight" resolve
  // against the user's Windows timezone, not the server's UTC clock.
  const timeLine = typeof clientNow === "string" && clientNow
    ? `\nThe user's local date and time right now is ${clientNow}${timeZone ? ` (timezone: ${timeZone})` : ""}. Interpret relative dates and times against this.`
    : "";

  const runId = request.headers.get("X-Lovable-AIG-Run-ID") ?? undefined;
  const provider = createOpenAICompatible({
    name: "lovable",
    baseURL: "https://ai.gateway.lovable.dev/v1",
    headers: { "Lovable-API-Key": key, "X-Lovable-AIG-SDK": "vercel-ai-sdk", ...(runId ? { "X-Lovable-AIG-Run-ID": runId } : {}) },
  });

  const result = streamText({
    model: provider(MODEL),
    system: SYSTEM + timeLine,
    messages: await convertToModelMessages(messages),
    abortSignal: request.signal,
  });
  return result.toUIMessageStreamResponse({
    originalMessages: messages,
    onError: (e: unknown) => {
      const s = (e as { statusCode?: number })?.statusCode;
      if (s === 429) return "Too many requests — please wait a moment.";
      if (s === 402) return "AI credits are used up. Add credits in Settings → Plans & credits.";
      return "Sorry, I couldn't reach the AI right now.";
    },
  });
}
