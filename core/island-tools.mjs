import { runtime } from "./runtime.mjs";
const number = new Intl.NumberFormat("es", { maximumSignificantDigits: 10 });
const pick = (length) => {
  const range = 2 ** 32,
    bound = range - (range % length);
  let v;
  do {
    v = crypto.getRandomValues(new Uint32Array(1))[0];
  } while (v >= bound);
  return v % length;
};
const lines = (s) => s.split(/\r?\n/);
const tools = [];
function add(group, label, hint, run) {
  tools.push({ group, label, hint, run });
}
for (const [label, fn] of Object.entries({
  Palabras: (s) => s.trim().split(/\s+/).filter(Boolean).length,
  Caracteres: (s) => [...s].length,
  "Bytes UTF-8": (s) => new TextEncoder().encode(s).length,
  "Tiempo de lectura": (s) => Math.ceil(s.trim().split(/\s+/).length / 220) + " min",
  Mayúsculas: (s) => s.toLocaleUpperCase("es"),
  Minúsculas: (s) => s.toLocaleLowerCase("es"),
  "Quitar tildes": (s) => s.normalize("NFD").replace(/\p{M}/gu, ""),
  "Limpiar espacios": (s) => s.trim().replace(/\s+/g, " "),
  "Orden alfabético": (s) =>
    lines(s)
      .sort((a, b) => a.localeCompare(b, "es"))
      .join("\n"),
  "Quitar duplicados": (s) => [...new Set(lines(s))].join("\n"),
  "Numerar líneas": (s) =>
    lines(s)
      .map((v, i) => i + 1 + ". " + v)
      .join("\n"),
  "Elegir una opción": (s) => {
    const a = lines(s).filter((x) => x.trim());
    return a[pick(a.length)];
  },
  "Invertir texto": (s) => [...s].reverse().join(""),
  "Crear slug": (s) =>
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, ""),
  "Extraer enlaces": (s) => s.match(/https?:\/\/[^\s<>"]+/gi)?.join("\n") || "Sin enlaces",
}))
  add("Texto", label, "Escribe o pega texto", fn);
for (const [label, fn] of Object.entries({
  "Formatear JSON": (s) => JSON.stringify(JSON.parse(s), null, 2),
  "Compactar JSON": (s) => JSON.stringify(JSON.parse(s)),
  "Codificar URL": encodeURIComponent,
  "Decodificar URL": decodeURIComponent,
  "Codificar Base64": (s) => btoa(String.fromCharCode(...new TextEncoder().encode(s))),
  "Decodificar Base64": (s) =>
    new TextDecoder("utf-8", { fatal: true }).decode(
      Uint8Array.from(atob(s), (c) => c.charCodeAt(0)),
    ),
  "Limpiar rastreadores": (s) => {
    const u = new URL(s);
    if (!/^https?:$/.test(u.protocol)) throw Error();
    for (const k of [...u.searchParams.keys()])
      if (/^(utm_|fbclid$|gclid$|msclkid$)/i.test(k)) u.searchParams.delete(k);
    return u.href;
  },
  "Dominio de un enlace": (s) => new URL(s).hostname,
  "Color HEX a RGB": (s) => {
    if (!/^#?[a-f0-9]{6}$/i.test(s)) throw Error();
    return (
      "rgb(" +
      s
        .replace("#", "")
        .match(/../g)
        .map((x) => parseInt(x, 16))
        .join(", ") +
      ")"
    );
  },
  "Huella SHA-256": async (s) =>
    Array.from(
      new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))),
      (n) => n.toString(16).padStart(2, "0"),
    ).join(""),
}))
  add("Web", label, "Texto o valor de entrada", fn);
for (const [unit, [a, b, k]] of [
  ["km", "mi", 0.621371192],
  ["m", "ft", 3.280839895],
  ["cm", "in", 1 / 2.54],
  ["kg", "lb", 2.204622622],
  ["g", "oz", 1 / 28.349523125],
  ["L", "gal EE. UU.", 1 / 3.785411784],
  ["km/h", "m/s", 1 / 3.6],
  ["kWh", "MJ", 3.6],
  ["ha", "m²", 10000],
  ["bar", "kPa", 100],
  ["MiB", "KiB", 1024],
  ["rad", "°", 180 / Math.PI],
  ["min", "s", 60],
  ["días", "h", 24],
  ["°C", "°F", 1.8],
].entries()) {
  const offset = a === "°C" ? 32 : 0;
  for (const [from, to, fn] of [
    [a, b, (n) => n * k + offset],
    [b, a, (n) => (n - offset) / k],
  ])
    add("Unidades", from + " → " + to, "Cantidad en " + from, (s) => {
      const input = Number(s.replace(",", "."));
      const n = runtime()?.convert(unit, Number(from === b), input) ?? fn(input);
      if (!Number.isFinite(n)) throw Error();
      return number.format(n) + " " + to;
    });
}
for (const [label, fn] of Object.entries({
  Suma: (a) => a.reduce((v, n) => v + n, 0),
  Promedio: (a) => a.reduce((v, n) => v + n, 0) / a.length,
  Mediana: (a) => {
    a.sort((x, y) => x - y);
    return (a[Math.floor(a.length / 2)] + a[Math.floor((a.length - 1) / 2)]) / 2;
  },
  Rango: (a) => Math.max(...a) - Math.min(...a),
  Porcentaje: ([a, b]) => (a * b) / 100,
  "Precio con descuento": ([a, b]) => a * (1 - b / 100),
  "Total con propina": ([a, b]) => a * (1 + b / 100),
  "Repartir cuenta": ([a, b]) => (b > 0 && Number.isInteger(b) ? a / b : NaN),
  "Variación porcentual": ([a, b]) => ((b - a) * 100) / Math.abs(a),
  Hipotenusa: ([a, b]) => Math.hypot(a, b),
}))
  add(
    "Cálculo",
    label,
    label === "Repartir cuenta"
      ? "Importe y personas"
      : label === "Variación porcentual"
        ? "Inicial y final"
        : /propina|descuento|Porcentaje/.test(label)
          ? "Importe y porcentaje"
          : "Números separados por espacios",
    (s) => {
      const a = s
        .trim()
        .split(/\s+/)
        .map((v) => Number(v.replace(",", ".")));
      const v = fn(a);
      if (!a.every(Number.isFinite) || !Number.isFinite(v)) throw Error();
      return number.format(v) + (label === "Variación porcentual" ? " %" : "");
    },
  );
for (const [label, fn] of Object.entries({
  "Lanzar moneda": () => (pick(2) ? "Cara" : "Cruz"),
  Dado: () => pick(6) + 1,
  UUID: () => crypto.randomUUID(),
  "Color al azar": () => "#" + pick(16777216).toString(16).padStart(6, "0"),
  "Fecha ISO": () => new Date().toISOString(),
  "Hora Unix": () => Math.floor(Date.now() / 1000),
}))
  add("Generar", label, "", fn);
export const islandTools = tools;
