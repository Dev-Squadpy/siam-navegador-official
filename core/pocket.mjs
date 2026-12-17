export function duration(ms) {
  const n = Math.max(0, Math.floor(ms / 1000));
  return [Math.floor(n / 3600), Math.floor(n / 60) % 60, n % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}
export function route(from, to, mode) {
  const q = new URLSearchParams({
    api: "1",
    origin: from.trim(),
    destination: to.trim(),
    travelmode: mode,
  });
  if (!from.trim() || !to.trim() || !["walking", "transit", "driving", "bicycling"].includes(mode))
    return "";
  return "https://www.google.com/maps/dir/?" + q.toString();
}
export function progress(done, total) {
  return total > 0 ? Math.max(0, Math.min(100, (100 * done) / total)) : 0;
}
export function elapsed(t, now) {
  return t.accumulated + (t.since === null ? 0 : Math.max(0, now - t.since));
}
export function changeTimer(t, now) {
  return t.since === null ? { ...t, since: now } : { since: null, accumulated: elapsed(t, now) };
}
