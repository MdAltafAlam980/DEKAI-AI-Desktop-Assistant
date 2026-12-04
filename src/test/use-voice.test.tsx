import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useVoice } from "@/hooks/use-voice";

class Recorder {
  static instance: Recorder;
  static isTypeSupported = () => true;
  state = "inactive";
  mimeType = "audio/webm;codecs=opus";
  ondataavailable: ((event: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor() { Recorder.instance = this; }
  start() { this.state = "recording"; }
  stop() { this.state = "inactive"; this.ondataavailable?.({ data: new Blob([new Uint8Array(2048)], { type: this.mimeType }) }); this.onstop?.(); }
}

describe("MediaRecorder voice input", () => {
  const stopTrack = vi.fn();
  beforeEach(() => {
    vi.stubGlobal("MediaRecorder", Recorder);
    Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: { getUserMedia: vi.fn().mockResolvedValue({ getTracks: () => [{ stop: stopTrack }] }) } });
    stopTrack.mockClear();
  });
  afterEach(() => { vi.unstubAllGlobals(); });
  it("records, transcribes, submits once, and releases the microphone", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response('data: {"type":"transcript.text.done","text":"add task buy milk"}\n\n', { headers: { "content-type": "text/event-stream" } })));
    const submit = vi.fn();
    const { result, unmount } = renderHook(() => useVoice(submit));
    await act(async () => { await result.current.listen(); });
    expect(result.current.state).toBe("recording");
    act(() => result.current.stop());
    await waitFor(() => expect(result.current.state).toBe("success"));
    expect(submit).toHaveBeenCalledExactlyOnceWith("add task buy milk");
    expect(stopTrack).toHaveBeenCalled();
    expect(fetch).toHaveBeenCalledWith("/api/transcribe", expect.objectContaining({ method: "POST", body: expect.any(FormData) }));
    unmount();
  });
  it("shows permission denial without submitting or uploading", async () => {
    vi.mocked(navigator.mediaDevices.getUserMedia).mockRejectedValue(new DOMException("denied", "NotAllowedError"));
    const submit = vi.fn(), fetchMock = vi.fn(); vi.stubGlobal("fetch", fetchMock);
    const { result } = renderHook(() => useVoice(submit));
    await act(async () => { await result.current.listen(); });
    expect(result.current.state).toBe("error");
    expect(result.current.error).toContain("permission was denied");
    expect(submit).not.toHaveBeenCalled(); expect(fetchMock).not.toHaveBeenCalled();
  });
  it("allows editing the final transcript without executing the command", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response('data: {"type":"transcript.text.done","text":"open calculator"}\n\n', { headers: { "content-type": "text/event-stream" } })));
    const submit = vi.fn(), draft = vi.fn();
    const { result } = renderHook(() => useVoice(submit, draft));
    await act(async () => { await result.current.listen({ submit: false }); });
    act(() => result.current.stop());
    await waitFor(() => expect(result.current.state).toBe("success"));
    expect(draft).toHaveBeenCalledExactlyOnceWith("open calculator");
    expect(submit).not.toHaveBeenCalled();
  });
  it("releases an active microphone on unmount without sending audio", async () => {
    const fetchMock = vi.fn(); vi.stubGlobal("fetch", fetchMock);
    const { result, unmount } = renderHook(() => useVoice(vi.fn()));
    await act(async () => { await result.current.listen(); });
    unmount();
    expect(stopTrack).toHaveBeenCalled(); expect(fetchMock).not.toHaveBeenCalled();
  });
  it("rejects empty recordings without uploading", async () => {
    const fetchMock = vi.fn(); vi.stubGlobal("fetch", fetchMock);
    const { result } = renderHook(() => useVoice(vi.fn()));
    await act(async () => { await result.current.listen(); });
    act(() => { Recorder.instance.state = "inactive"; Recorder.instance.onstop?.(); });
    expect(result.current.state).toBe("error"); expect(fetchMock).not.toHaveBeenCalled();
  });
  it("surfaces network failure and permits a fresh recording", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    const submit = vi.fn();
    const { result } = renderHook(() => useVoice(submit));
    await act(async () => { await result.current.listen(); });
    act(() => result.current.stop());
    await waitFor(() => expect(result.current.state).toBe("error"));
    expect(result.current.error).toContain("internet connection"); expect(submit).not.toHaveBeenCalled();
    await act(async () => { await result.current.listen(); });
    expect(result.current.state).toBe("recording");
  });
  it("does not request a microphone when no audio format is supported", async () => {
    const support = vi.spyOn(Recorder, "isTypeSupported").mockReturnValue(false);
    const { result } = renderHook(() => useVoice(vi.fn()));
    await act(async () => { await result.current.listen(); });
    expect(result.current.state).toBe("error"); expect(navigator.mediaDevices.getUserMedia).not.toHaveBeenCalled();
    support.mockRestore();
  });
});