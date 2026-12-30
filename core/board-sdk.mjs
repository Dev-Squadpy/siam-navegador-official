import { WIDGETS } from "./appearance.mjs";
import { packs, cleanStudio } from "./widget-studio.mjs";

export function board(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw Error("Paquete inválido");
  const allowed = ["schema", "name", "widgets", "version", "author", "style", "permissions"];
  if (
    Object.keys(input).some((k) => !allowed.includes(k)) ||
    input.schema !== 1 ||
    !Array.isArray(input.permissions) ||
    input.permissions.length
  )
    throw Error("Solo se admiten diseños v1 sin permisos adicionales");
  const { name, widgets, style = {}, author, version } = input;
  if (
    typeof name !== "string" ||
    !name.trim() ||
    name.length > 52 ||
    typeof author !== "string" ||
    author.length > 48 ||
    typeof version !== "string" ||
    !/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(version)
  )
    throw Error("Revisa nombre, versión y autor");
  if (
    !Array.isArray(widgets) ||
    !widgets.length ||
    widgets.length > Object.keys(WIDGETS).length ||
    widgets.some((x) => typeof x !== "string" || !Object.hasOwn(WIDGETS, x))
  )
    throw Error("Elige tarjetas del catálogo");
  if (
    !style ||
    typeof style !== "object" ||
    Array.isArray(style) ||
    Object.keys(style).some((x) => !Object.hasOwn(cleanStudio({}), x))
  )
    throw Error("Estilo no admitido");
  return {
    schema: 1,
    name: name.trim(),
    author,
    version,
    permissions: [],
    widgets: [...new Set(widgets)],
    style: cleanStudio(style),
  };
}
export function snapshot(name, s) {
  return board({
    schema: 1,
    name,
    version: "1.0.0",
    author: "Local",
    permissions: [],
    widgets: s.homeWidgets,
    style: cleanStudio(s),
  });
}
export function settingsFor(input) {
  const b = board(input);
  return { ...b.style, homeWidgets: b.widgets };
}
export const catalog = Object.entries(packs).map(([name, widgets], i) =>
  board({
    schema: 1,
    name,
    author: "Siam",
    version: "1.0.0",
    widgets,
    permissions: [],
    style: {
      widgetPack: name,
      studioLayout: ["bento", "grid", "masonry"][i % 3],
      studioTint: [
        "#99bdeb",
        "#a088f5",
        "#ffc896",
        "#b7e5bb",
        "#8ad8e9",
        "#ffc1b4",
        "#d2d4dc",
        "#9ce5d2",
        "#ffa18b",
      ][i],
      wideWidgets: [widgets[0]],
    },
  }),
);
export function fromPrompt(text, raw) {
  const ids = JSON.parse(
    raw
      .trim()
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/```$/, ""),
  );
  return board({
    schema: 1,
    name: text.trim().slice(0, 50),
    widgets: ids,
    permissions: [],
    version: "1.0.0",
    author: "Creator",
    style: { studioLayout: "bento", studioTint: text.match(/#[0-9a-f]{6}/i)?.[0] || "#bda8fc" },
  });
}
