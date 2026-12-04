// Electron coordinates are device-independent pixels; screen work areas include scaling.
function visiblePosition(position, width, height, displays) {
  const areas = displays.map((d) => d.workArea);
  const candidate = Array.isArray(position) && position.every(Number.isFinite) ? position : null;
  const area = areas.find((a) => candidate && candidate[0] + width > a.x && candidate[0] < a.x + a.width && candidate[1] + height > a.y && candidate[1] < a.y + a.height) || areas[0];
  if (!area) return [0, 0];
  const x = candidate?.[0] ?? area.x + area.width - width - 24;
  const y = candidate?.[1] ?? area.y + area.height - height - 48;
  return [Math.round(Math.max(area.x, Math.min(x, area.x + area.width - width))), Math.round(Math.max(area.y, Math.min(y, area.y + area.height - height)))];
}
module.exports = { visiblePosition };