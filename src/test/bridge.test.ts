import { afterEach, describe, expect, it, vi } from "vitest";
import { getBridge, syncDesktopAlarms } from "@/lib/bridge";

afterEach(() => { delete window.dekai; });

describe("desktop bridge compatibility", () => {
  it("returns an unsupported result in browser mode", async () => {
    expect(getBridge()).toBeNull();
    expect(await syncDesktopAlarms([])).toMatchObject({ ok: false, unsupported: true });
  });

  it("safely supports an older preload missing every new window/alarm method", async () => {
    const launchApp = vi.fn(async () => ({ ok: true }));
    window.dekai = { launchApp };
    const bridge = getBridge();
    expect(await syncDesktopAlarms([])).toMatchObject({ ok: false, unsupported: true });
    expect(await bridge?.openCompact()).toMatchObject({ ok: false, unsupported: true });
    expect(await bridge?.closeCompact()).toMatchObject({ ok: false, unsupported: true });
    expect(await bridge?.expandFull()).toMatchObject({ ok: false, unsupported: true });
    expect(await bridge?.setFloating(true)).toMatchObject({ ok: false, unsupported: true });
    expect(await bridge?.moveFloating(1, 2)).toMatchObject({ ok: false, unsupported: true });
    const unsubscribe = bridge?.onAlarmFired(() => {});
    expect(() => unsubscribe?.()).not.toThrow();
    expect(await bridge?.launchApp("Notepad")).toEqual({ ok: true });
    expect(launchApp).toHaveBeenCalledWith("Notepad");
    expect(getBridge()).toBe(bridge);
  });

  it("passes the exact active alarm list to native synchronization", async () => {
    const syncAlarms = vi.fn(async () => ({ ok: true }));
    window.dekai = { syncAlarms };
    const alarms = [{ id: "alarm-1", text: "Stretch", due: 1793874000000 }];
    expect(await syncDesktopAlarms(alarms)).toEqual({ ok: true });
    expect(syncAlarms).toHaveBeenCalledWith(alarms);
  });

  it("handles a new preload with an old main process", async () => {
    window.dekai = { syncAlarms: vi.fn().mockRejectedValue(new Error("No handler registered for 'dekai:syncAlarms'")) };
    expect(await syncDesktopAlarms([])).toMatchObject({ ok: false, unsupported: true });
  });

  it("preserves the legacy successful void result", async () => {
    window.dekai = { syncAlarms: vi.fn().mockResolvedValue(undefined) };
    expect(await syncDesktopAlarms([])).toEqual({ ok: true });
  });

  it("returns synchronization failure without an unhandled rejection", async () => {
    window.dekai = { syncAlarms: vi.fn().mockRejectedValue(new Error("IPC disconnected")) };
    expect(await syncDesktopAlarms([])).toEqual({ ok: false, error: "IPC disconnected" });
  });
});