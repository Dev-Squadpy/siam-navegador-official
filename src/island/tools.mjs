export const units = {
  Longitud: { m: 1, km: 1000, cm: 0.01, mm: 0.001, mi: 1609.344, ft: 0.3048, in: 0.0254 },
  Masa: { kg: 1, g: 0.001, lb: 0.45359237, oz: 0.028349523125 },
  Tiempo: { s: 1, min: 60, h: 3600, d: 86400 },
  Datos: { B: 1, KB: 1000, MB: 1e6, GB: 1e9, MiB: 1048576, GiB: 1073741824 },
  Volumen: { L: 1, mL: 0.001, "gal US": 3.785411784 },
  Temperatura: { "°C": [1, 0], "°F": [5 / 9, 32], K: [1, 273.15] },
  Velocidad: { "km/h": 1, "m/s": 3.6, mph: 1.609344 },
};
export function solve(source, group, from, to) {
  const s = source
    .replaceAll(",", ".")
    .replaceAll("×", "*")
    .replaceAll("÷", "/")
    .replace(/\s+/g, "");
  if (!s || s.length > 150) throw Error("Introduce una operación");
  let i = 0;
  function term() {
    if (s[i] === "-") {
      i++;
      return -term();
    }
    let n;
    if (s[i] === "(") {
      i++;
      n = sum();
      if (s[i++] !== ")") throw Error("Falta cerrar paréntesis");
    } else {
      const m = /^(?:\d+\.?\d*|\.\d+)/.exec(s.slice(i));
      if (!m) throw Error("Operación incompleta");
      i += m[0].length;
      n = Number(m[0]);
    }
    if (s[i] === "%") {
      i++;
      n /= 100;
    }
    return n;
  }
  function product() {
    let n = term();
    while (["*", "/"].includes(s[i])) n = s[i++] === "*" ? n * term() : n / term();
    return n;
  }
  function sum() {
    let n = product();
    while (["+", "-"].includes(s[i])) n += s[i++] === "+" ? product() : -product();
    return n;
  }
  let n = sum();
  if (group) {
    let a = units[group][from],
      b = units[group][to];
    n = Array.isArray(a) ? ((n - a[1]) * a[0]) / b[0] + b[1] : (n * a) / b;
  }
  if (i !== s.length || !Number.isFinite(n)) throw Error("Revisa la operación");
  return String(Number(n.toPrecision(12)));
}
export function parseLyrics(text) {
  if (typeof text !== "string") return [];
  const part = text.slice(0, 60000);
  const offset = Number(part.match(/\[offset:([+-]?\d+)\]/i)?.[1] || 0) / 1000;
  return part
    .split("\n")
    .flatMap((row) => {
      const line = row.replace(/^(?:\[\d{1,3}:\d{2}(?:\.\d+)?\])+/, "").trim();
      if (!line) return [];
      return Array.from(row.matchAll(/\[(\d{1,3}):(\d{2}(?:\.\d+)?)\]/g), (m) => ({
        at: Math.max(0, +m[1] * 60 + Number(m[2]) - offset),
        line,
      }));
    })
    .sort((a, b) => a.at - b.at);
}
export function lyricIndex(lines, seconds) {
  let lo = 0,
    hi = lines.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (lines[mid].at <= seconds) lo = mid + 1;
    else hi = mid;
  }
  return lo - 1;
}
export function currentLyric(lines, seconds) {
  return lines[lyricIndex(lines, seconds)]?.line || "";
}
export function activityBus(allowed, notify) {
  const events = new Map(),
    timers = new Map();
  function remove(kind) {
    clearTimeout(timers.get(kind));
    timers.delete(kind);
    if (events.delete(kind)) notify([...events.values()]);
  }
  return {
    send(event) {
      if (
        !event ||
        !allowed.includes(event.kind) ||
        event.private ||
        typeof event.title !== "string" ||
        !["running", "done", "error"].includes(event.status)
      )
        return false;
      const { kind, title, status } = event;
      clearTimeout(timers.get(kind));
      events.set(kind, { kind, title: title.slice(0, 100), status });
      timers.set(
        kind,
        setTimeout(() => remove(kind), status === "running" ? 30000 : 3600),
      );
      notify([...events.values()]);
      return true;
    },
    remove,
    dispose() {
      timers.forEach(clearTimeout);
      timers.clear();
      events.clear();
    },
  };
}
