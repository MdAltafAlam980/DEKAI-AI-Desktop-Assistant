// Execute the real CommonJS preload/main modules against a narrow Electron harness.
// Native window behavior is verified separately in Electron, not simulated in the app.
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { createRequire } from "node:module";
import { describe, expect, it, vi } from "vitest";

describe("Electron alarm contract and security", () => {
  it("exposes syncAlarms through the real preload and handles old main versions", async () => {
    let bridge: any;
    const invoke = vi.fn().mockResolvedValue({ ok: true });
    runInNewContext(readFileSync("electron/preload.cjs", "utf8"), {
      require: () => ({ contextBridge: { exposeInMainWorld: (_: string, value: unknown) => { bridge = value; } }, ipcRenderer: { invoke } }),
    });
    expect(typeof bridge.syncAlarms).toBe("function");
    expect(await bridge.syncAlarms([])).toEqual({ ok: true });
    expect(invoke).toHaveBeenCalledWith("dekai:syncAlarms", []);
    invoke.mockRejectedValueOnce(new Error("No handler registered for 'dekai:syncAlarms'"));
    expect(await bridge.syncAlarms([])).toMatchObject({ ok: false, unsupported: true });
  });

  it("registers every preload channel in main and returns an explicit alarm result", async () => {
    const handlers = new Map<string, Function>();
    const localRequire = createRequire(`${process.cwd()}/electron/main.cjs`);
    const timers: Function[] = [];
    let fakeNow = Date.now();
    const source = readFileSync("electron/main.cjs", "utf8");
    const notification = vi.fn();
    const electron = {
      app: { getPath: () => "/tmp", requestSingleInstanceLock: () => false, quit: vi.fn() },
      ipcMain: { handle: (name: string, handler: Function) => handlers.set(name, handler) },
      Notification: class { show = notification; },
    };
    runInNewContext(source, {
      require: (name: string) => name.startsWith("./") ? localRequire(name) : name === "electron" ? electron : name === "path" ? { join: (...parts: string[]) => parts.join("/") } : name === "fs" ? { readFileSync: () => { throw new Error("first run"); }, writeFileSync: vi.fn() } : {},
      process: { env: {}, platform: "linux" }, __dirname: "/tmp", URL, Date: class extends Date { static override now() { return fakeNow; } },
      setTimeout: (fn: Function) => { timers.push(fn); return timers.length; }, clearTimeout: vi.fn(),
    });
    const preload = readFileSync("electron/preload.cjs", "utf8");
    for (const match of preload.matchAll(/ipcRenderer\.invoke\("([^"]+)"/g)) expect(handlers.has(match[1] ?? "")).toBe(true);
    const handler = handlers.get("dekai:syncAlarms");
    const event = { senderFrame: { url: "https://dekai.lovable.app" } };
    expect(handler?.(event, [{ id: "1", text: "Stretch", due: Date.now() + 60000 }])).toEqual({ ok: true });
    expect(timers).toHaveLength(1);
    expect(handler?.(event, [{ id: "1", text: "Stretch", due: Date.now() + 120000 }])).toEqual({ ok: true });
    expect(timers).toHaveLength(2); // edits replace the existing timer
    fakeNow += 1000000;
    timers[1]?.();
    expect(notification).toHaveBeenCalledOnce();
    expect(handler?.(event, [null])).toEqual({ ok: false, error: "Invalid alarm list" });
    expect(() => handler?.({ senderFrame: { url: "https://example.com" } }, [])).toThrow("Blocked");
    expect(source).toContain("contextIsolation: true, nodeIntegration: false, sandbox: true");
    expect(source).not.toContain("'unsafe-eval'");
    const claim = handlers.get("dekai:claimAlarm");
    expect(claim?.(event, "one", 123)).toEqual({ ok: true });
    expect(claim?.(event, "one", 123)).toEqual({ ok: false });
    expect(claim?.(event, "one", 456)).toEqual({ ok: true });
  });
});