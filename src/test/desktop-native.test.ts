import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
const require = createRequire(import.meta.url);
const { visiblePosition } = require("../../electron/window-position.cjs");
const { windowsAlarm } = require("../../electron/windows-alarm.cjs");
const { createWakeManager } = require("../../electron/wake-manager.cjs");

describe("native safety and setup", () => {
  const displays = [{ workArea: { x: 0, y: 0, width: 1920, height: 1080 } }, { workArea: { x: -1280, y: 0, width: 1280, height: 720 } }];
  it("preserves the orb on a left-hand second monitor", () => {
    expect(visiblePosition([-500, 300], 88, 88, displays)).toEqual([-500, 300]);
  });
  it("returns the orb to a visible display after unplugging a monitor", () => {
    expect(visiblePosition([-2000, 2000], 88, 88, displays.slice(0, 1))).toEqual([0, 992]);
  });
  it("clamps a compact window inside the work area", () => {
    expect(visiblePosition([1900, 1000], 420, 640, displays)).toEqual([1500, 440]);
  });
  it("does not claim Windows scheduling in Linux", async () => {
    expect(await windowsAlarm("test", Date.now() + 60000)).toMatchObject({ ok: false, unsupported: true });
  });
  it("reports missing trained models instead of simulated listening", () => {
    const manager = createWakeManager(() => {}, () => {});
    expect(manager.configure(true)).toMatchObject({ ok: false, state: "error" });
    expect(manager.configure(false)).toMatchObject({ ok: true, state: "off" });
  });
});