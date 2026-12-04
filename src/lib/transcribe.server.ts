
import { MAX_AUDIO_BYTES, audioExtension } from "./voice-audio";

export async function transcribe(
  config: { apiKey: string; model: string },
  file: File,
  signal: AbortSignal
) {
  const audioBytes = Buffer.from(await file.arrayBuffer()).toString("base64");

  return fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${config.model}:generateContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": config.apiKey,
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text: "Transcribe the spoken words in this audio exactly. Return only the transcription, without explanations or descriptions. Preserve the language spoken.",
              },
              {
                inline_data: {
                  mime_type: file.type || "audio/webm",
                  data: audioBytes,
                },
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0,
        },
      }),
      signal,
    }
  );
}

export async function handleTranscription(request: Request) {
  const fail = (error: string, status: number) =>
    Response.json(
      { error },
      { status, headers: { "Cache-Control": "no-store" } }
    );

  if (
    request.headers.get("origin") !== new URL(request.url).origin ||
    request.headers.get("X-DEKAI-Voice") !== "1"
  ) {
    return fail("Voice requests must come from DEKAI.", 403);
  }

  if (!request.headers.get("content-type")?.startsWith("multipart/form-data")) {
    return fail("Upload a supported audio recording.", 415);
  }

  const maxBody = MAX_AUDIO_BYTES + 64 * 1024;
  const contentLength = Number(request.headers.get("content-length") || 0);

  if (contentLength > maxBody) {
    return fail("Recording is too large. Record a shorter message.", 413);
  }

  try {
    const reader = request.body?.getReader();

    if (!reader) {
      return fail("No recording was received.", 400);
    }

    const chunks: Uint8Array[] = [];
    let size = 0;

    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;

      size += chunk.value.byteLength;

      if (size > maxBody) {
        await reader.cancel();
        return fail("Recording is too large. Record a shorter message.", 413);
      }

      chunks.push(chunk.value);
    }

    const bytes = new Uint8Array(size);
    let offset = 0;

    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.length;
    }

    const form = await new Response(bytes, {
      headers: {
        "Content-Type": request.headers.get("content-type") ?? "",
      },
    }).formData();

    const file = form.get("file");

    if (!(file instanceof File) || file.size < 1024) {
      return fail("Recording is empty or too short. Please try again.", 400);
    }

    if (file.size > MAX_AUDIO_BYTES) {
      return fail("Recording is too large. Record a shorter message.", 413);
    }

    if (!audioExtension(file.type)) {
      return fail("Unsupported audio format. Use WebM, MP4, or WAV.", 415);
    }

    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return fail("GEMINI_API_KEY is missing from your .env file.", 503);
    }

    const upstream = await transcribe(
      {
        apiKey,
        model: "gemini-3.5-flash-lite",
      },
      file,
      request.signal
    );

    if (!upstream.ok) {
      const details = await upstream.text();
      console.error("Gemini transcription error:", upstream.status, details);

      return fail(
        `Gemini transcription failed (${upstream.status}). Check your Gemini API key and model access.`,
        upstream.status
      );
    }

    const result = await upstream.json();

    const transcript =
      result?.candidates?.[0]?.content?.parts
        ?.map((part: { text?: string }) => part.text || "")
        .join("")
        .trim() || "";

    if (!transcript) {
      return fail("No speech was detected. Please try again.", 422);
    }

    // Send the completed transcript in the SSE format used by DEKAI.
    const encoder = new TextEncoder();
    const payload = JSON.stringify({
      type: "transcript.text.done",
      text: transcript,
    });

    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(
          encoder.encode(`event: transcript.text.done\ndata: ${payload}\n\n`)
        );
        controller.close();
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-store",
        "Connection": "keep-alive",
      },
    });
  } catch (error) {
    if (request.signal.aborted) {
      return new Response(null, { status: 499 });
    }

    console.error("Transcription error:", error);
    return fail("Could not process the recording. Please try again.", 500);
  }
}
