const { spawn } = require("child_process");
// Fixed PowerShell program; user values enter as JSON on stdin, never shell text.
const script = `
$ErrorActionPreference = 'Stop'
$v = [Console]::In.ReadToEnd() | ConvertFrom-Json
$name = 'DEKAI-' + $v.id
if ($v.cancel) {
  Unregister-ScheduledTask -TaskName $name -Confirm:$false -ErrorAction SilentlyContinue
} else {
  $action = New-ScheduledTaskAction -Execute $v.exe -Argument $v.arguments
  $trigger = New-ScheduledTaskTrigger -Once -At ([DateTimeOffset]::FromUnixTimeMilliseconds([long]$v.due).LocalDateTime)
  $settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
  $principal = New-ScheduledTaskPrincipal -UserId ([System.Security.Principal.WindowsIdentity]::GetCurrent().Name) -LogonType Interactive -RunLevel Limited
  Register-ScheduledTask -TaskName $name -Action $action -Trigger $trigger -Settings $settings -Principal $principal -Force | Out-Null
}
`;
function windowsAlarm(id, due, cancel = false) {
  if (process.platform !== "win32") return Promise.resolve({ ok: false, unsupported: true, error: "Windows scheduled alarms require Windows." });
  if (typeof id !== "string" || !/^[a-zA-Z0-9-]{1,64}$/.test(id) || (!cancel && (!Number.isFinite(due) || due <= Date.now()))) return Promise.resolve({ ok: false, error: "Invalid scheduled alarm" });
  return new Promise((resolve) => {
    const child = spawn("powershell.exe", ["-NoProfile", "-NonInteractive", "-EncodedCommand", Buffer.from(script, "utf16le").toString("base64")], { shell: false, windowsHide: true, stdio: ["pipe", "ignore", "ignore"] });
    let settled = false;
    const finish = (result) => { if (!settled) { settled = true; clearTimeout(timer); resolve(result); } };
    const timer = setTimeout(() => { child.kill(); finish({ ok: false, error: "Windows scheduling timed out." }); }, 15000);
    child.on("error", () => finish({ ok: false, error: "Could not start Windows Task Scheduler." }));
    child.on("exit", (code) => finish(code === 0 ? { ok: true } : { ok: false, error: "Windows could not register this alarm. Check Task Scheduler permissions." }));
    const appArg = process.defaultApp ? `"${require("path").resolve(__dirname, "..")}" ` : "";
    child.stdin.on("error", () => {});
    child.stdin.end(JSON.stringify({ id, due, cancel, exe: process.execPath, arguments: `${appArg}--hidden --scheduled-alarm=${id}` }));
  });
}
module.exports = { windowsAlarm };