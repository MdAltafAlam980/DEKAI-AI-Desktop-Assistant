const path = require("path");
const fs = require("fs");
const { spawn } = require("child_process");

function createWakeManager(publish, wake) {
  let worker = null, status = { state: "off" }, desired = false, paused = false;
  const send = (value) => { status = value; publish(value); };
  const stop = () => { const child = worker; worker = null; child?.kill(); send({ state: "off" }); };
  const start = () => {
    if (worker || !desired || paused) return;
    const models = (process.env.DEKAI_WAKE_MODELS || "").split(path.delimiter).filter(Boolean);
    const python = process.env.DEKAI_WAKE_PYTHON;
    if (!python || !fs.existsSync(python) || !models.length || models.some((m) => !path.isAbsolute(m) || !fs.existsSync(m) || path.extname(m).toLowerCase() !== ".onnx")) {
      send({ state: "error", error: "Local wake detection needs the Python listener and trained Hey/Hello DEKAI models. See the desktop setup instructions." });
      return;
    }
    send({ state: "starting" });
    const args = [path.join(__dirname, "wake-worker.py"), ...models.flatMap((m) => ["--model", m])];
    if (process.env.DEKAI_WAKE_DEVICE) args.push("--device", process.env.DEKAI_WAKE_DEVICE);
    const child = spawn(python, args, { shell: false, windowsHide: true, stdio: ["ignore", "pipe", "ignore"] });
    worker = child;
    let buffer = "";
    child.stdout.on("data", (chunk) => {
      if (worker !== child) return;
      buffer += chunk.toString();
      if (buffer.length > 8192) { stop(); send({ state: "error", error: "Invalid local listener response." }); return; }
      let index;
      while ((index = buffer.indexOf("\n")) >= 0) {
        const line = buffer.slice(0, index); buffer = buffer.slice(index + 1);
        try {
          const message = JSON.parse(line);
          if (message.type === "ready") send({ state: "armed" });
          else if (message.type === "wake" && status.state === "armed") { paused = true; stop(); wake(); }
          else if (message.type === "error") { stop(); send({ state: "error", error: "Local listener failed. Check microphone access, model files and dependencies." }); }
        } catch { /* Ignore unrecognized local process output. */ }
      }
    });
    const failed = () => { if (worker === child) { worker = null; send({ state: "error", error: "Local wake listener stopped. Check its installation, then switch hands-free off and on." }); } };
    child.on("error", failed); child.on("exit", failed);
  };
  return {
    configure(on) { desired = on; if (!on) { paused = false; stop(); } else start(); return { ok: status.state !== "error", ...status }; },
    pause(on) { paused = on; if (on) stop(); else start(); },
    status: () => status,
    stop,
  };
}
module.exports = { createWakeManager };