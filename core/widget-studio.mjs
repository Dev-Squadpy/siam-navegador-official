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
  ...extras,
};
export const packs = {
  Glass: ["world", "weather", "agenda", "audio", "battery"],
  Cyberpunk: ["network", "transfers", "tabs", "audio", "palette"],
  Pixel: ["pet", "game", "aquarium", "photos"],
  Zen: ["clock", "focus", "ambient", "habits", "countdown"],
  Developer: ["tracker", "snippets", "json", "local", "trending", "qr", "palette"],
  Cozy: ["notes", "tasks", "pet", "sketch", "flash", "calc"],
};
export function cleanStudio(input) {
  return {
    widgetPack: Object.hasOwn(packs, input.widgetPack) ? input.widgetPack : "Glass",
    wideWidgets: Array.isArray(input.wideWidgets)
      ? [...new Set(input.wideWidgets.filter((k) => Object.hasOwn(modules, k)))]
      : [],
  };
}
export function moveWidget(items, id, dir) {
  const i = items.indexOf(id);
  if (i < 0 || i + dir < 0 || i + dir >= items.length) return items;
  const next = items.slice();
  next.splice(i, 1);
  next.splice(i + dir, 0, id);
  return next;
}
