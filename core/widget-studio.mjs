import { runtime } from "./runtime.mjs";
import { extras } from "./widget-extras.mjs";
export const modules = {
  world: "Relojes del mundo",
  countdown: "Cuenta regresiva",
  tracker: "Tiempo de proyecto",
  sketch: "Pizarra",
  flash: "Tarjetas de estudio",
  calc: "Calculadora y conversión",
  clip: "Portapapeles",
  snippets: "Fragmentos de código",
  json: "Formateador JSON",
  palette: "Color y contraste",
  qr: "Generador QR",
  trending: "GitHub Trending",
  local: "Proyectos locales",
  photos: "Galería y GIF",
  pet: "Molly",
  ambient: "Sonido ambiental",
  audio: "Música de pestañas",
  battery: "Batería",
  network: "Conexión",
  transfers: "Descargas",
  tabs: "Pestañas",
  aquarium: "Acuario",
  game: "Memoria",
  prompter: "Teleprónter",
  breathe: "Respiración",
  clips: "Recortes rápidos",
  ...extras,
  ...{
    metric0: "Descuento",
    metric1: "Con impuestos",
    metric2: "Dividir cuenta",
    metric3: "Superficie",
    metric4: "Meta de ahorro",
    metric5: "Sesión de lectura",
    metric6: "Ruta",
    metric7: "Energía",
    metric8: "Tiempo de descarga",
    metric9: "Honorarios",
    metric10: "Densidad",
    metric11: "Ritmo de escritura",
  },
};
export const packs = {
  Glass: ["world", "weather", "agenda", "audio", "battery"],
  Cyberpunk: ["network", "transfers", "tabs", "audio", "palette"],
  Pixel: ["pet", "game", "aquarium", "photos"],
  Zen: ["clock", "focus", "ambient", "habits", "countdown"],
  Developer: ["tracker", "snippets", "json", "local", "trending", "qr", "palette"],
  Cozy: ["notes", "tasks", "pet", "sketch", "flash", "calc"],
  Mono: ["clock", "notes", "metric5", "focus"],
  Trip: ["weather", "metric2", "metric6", "world"],
  Desk: ["metric8", "metric9", "tracker", "tasks"],
};
export function cleanStudio(input) {
  return {
    studioLayout: ["grid", "bento", "masonry"].includes(input.studioLayout)
      ? input.studioLayout
      : "grid",
    studioRadius: Number.isInteger(input.studioRadius)
      ? Math.max(0, Math.min(40, input.studioRadius))
      : 24,
    studioBlur: Number.isInteger(input.studioBlur)
      ? Math.max(0, Math.min(32, input.studioBlur))
      : 16,
    studioOpacity: Number.isInteger(input.studioOpacity)
      ? Math.max(55, Math.min(100, input.studioOpacity))
      : 90,
    studioTint:
      typeof input.studioTint === "string" && /^#[a-f0-9]{6}$/i.test(input.studioTint)
        ? input.studioTint
        : "",
    studioFont: ["system-ui", "serif", "monospace", "inherit"].includes(input.studioFont)
      ? input.studioFont
      : "inherit",
    widgetPack: Object.hasOwn(packs, input.widgetPack) ? input.widgetPack : "Glass",
    wideWidgets: Array.isArray(input.wideWidgets)
      ? [...new Set(input.wideWidgets.filter((k) => Object.hasOwn(modules, k)))]
      : [],
  };
}
export function moveWidget(items, id, dir) {
  const i = items.indexOf(id);
  if (!Number.isSafeInteger(dir) || Math.abs(dir) >= items.length) return items;
  const dest =
    runtime()?.widget_target(i, dir, items.length) ??
    (i < 0 || i + dir < 0 || i + dir >= items.length ? -1 : i + dir);
  if (dest < 0) return items;
  const next = items.slice();
  next.splice(i, 1);
  next.splice(dest, 0, id);
  return next;
}
