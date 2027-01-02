import { shelfDefault, cleanShelf } from "./shelf.mjs";
import { readableText } from "./colors.mjs";
import { modules, cleanStudio } from "./widget-studio.mjs";
export const WIDGETS = {
  ...modules,
  agenda: "Agenda",
  tasks: "Tareas",
  notes: "Notas",
  recents: "Recientes",
  tools: "Herramientas",
  clock: "Reloj",
  progress: "Progreso",
  habits: "Hábitos",
  focus: "Concentración",
  weather: "Clima",
  services: "Aplicaciones",
};
export const SURFACES = {
  global: "Todo el navegador",
  page: "Página",
  sidebar: "Columna",
  search: "Buscador",
  chrome: "Barra y pestañas",
  island: "Islas de actividad",
  frame: "Bordes",
  widget: "Widgets",
  menu: "Menú",
};
const pulseIds = [
  "week",
  "todos",
  "shield",
  "memo",
  "time",
  "next",
  "list",
  "timer",
  "charge",
  "habit",
  "mood",
];
export const APPEARANCE_DEFAULTS = {
  islandShelf: shelfDefault,
  dockTone: "mint",
  dockPins: ["focus", "calc", "pet"],
  homePulse: [],
  pulseTiles: {},
  homeWidgets: [],
  ...cleanStudio({}),
  sidebarWidth: 240,
  sidebarMode: "full",
  shortcutGap: 8,
  typeZones: {},
  surfaceStyles: {},
  widgetOpacity: 80,
  homeReadability: "solid",
  frameWidth: 2,
};
export const hex = (v, fallback = "#8b5cf6") =>
  /^#[a-f0-9]{6}$/i.test(v || "") ? v.toLowerCase() : fallback;
export function cleanAppearance(input = {}, image = () => "") {
  const bounded = (key, min, max) =>
    Number.isFinite(input[key])
      ? Math.max(min, Math.min(max, Math.round(input[key])))
      : APPEARANCE_DEFAULTS[key];
  const typeZones = Object.fromEntries(
    ["app", "sidebar", "island", "search", "calendar", "chrome"].flatMap((k) => {
      const v = input.typeZones?.[k];
      return typeof v === "string" && /^[a-z0-9-]{1,64}$/.test(v) ? [[k, v]] : [];
    }),
  );
  const surfaceStyles = {};
  for (const key of Object.keys(SURFACES)) {
    const s = input.surfaceStyles?.[key];
    if (!s || typeof s !== "object") continue;
    surfaceStyles[key] = {
      mode: [
        "theme",
        "solid",
        "gradient",
        "animated",
        "image",
        ...(key === "global" ? [] : ["inherit"]),
      ].includes(s.mode)
        ? s.mode
        : "theme",
      color: hex(s.color),
      secondary: hex(s.secondary, "#38bdf8"),
      angle: Number.isFinite(s.angle) ? Math.max(0, Math.min(360, Math.round(s.angle))) : 135,
      speed: Number.isFinite(s.speed) ? Math.max(4, Math.min(60, Math.round(s.speed))) : 18,
      image: image(s.image),
      blur: Number.isFinite(s.blur) ? Math.max(0, Math.min(32, Math.round(s.blur))) : 0,
      opacity: Number.isFinite(s.opacity) ? Math.max(0, Math.min(100, Math.round(s.opacity))) : 100,
      tint: Number.isFinite(s.tint) ? Math.max(0, Math.min(90, Math.round(s.tint))) : 0,
      position: ["center", "top", "bottom", "left", "right"].includes(s.position)
        ? s.position
        : "center",
      fit: s.fit === "contain" ? "contain" : "cover",
    };
  }
  return {
    ...cleanStudio(input),
    islandShelf: cleanShelf(input.islandShelf, WIDGETS),
    homeReadability: input.homeReadability === "glass" ? "glass" : "solid",
    dockTone: ["sunset", "mono"].includes(input.dockTone) ? input.dockTone : "mint",
    dockPins: Array.isArray(input.dockPins)
      ? [
          ...new Set(
            input.dockPins.filter((k) => typeof k === "string" && Object.hasOwn(WIDGETS, k)),
          ),
        ].slice(0, 6)
      : ["focus", "calc", "pet"],
    homePulse: Array.isArray(input.homePulse)
      ? [...new Set(input.homePulse.filter((k) => pulseIds.includes(k)))]
      : [],
    pulseTiles: Object.fromEntries(
      pulseIds.flatMap((k) => {
        const t = input.pulseTiles?.[k];
        if (!t || typeof t !== "object") return [];
        return [
          [
            k,
            {
              skin: ["paper", "ink", "glass"].includes(t.skin) ? t.skin : "glow",
              radius: [10, 16, 32].includes(t.radius) ? t.radius : 22,
              span: [2, 3].includes(t.span) ? t.span : 1,
              ...(typeof t.ink === "string" && /^#[a-f\d]{6}$/i.test(t.ink) ? { ink: t.ink } : {}),
            },
          ],
        ];
      }),
    ),
    homeWidgets: Array.isArray(input.homeWidgets)
      ? [...new Set(input.homeWidgets.filter((k) => Object.hasOwn(WIDGETS, k)))]
      : [],
    sidebarWidth: bounded("sidebarWidth", 180, 420),
    sidebarMode: ["full", "rail", "edge"].includes(input.sidebarMode) ? input.sidebarMode : "full",
    shortcutGap: bounded("shortcutGap", 0, 24),
    widgetOpacity: bounded("widgetOpacity", 0, 100),
    frameWidth: bounded("frameWidth", 0, 16),
    surfaceStyles,
    typeZones,
  };
}
export function surfaceBackground(surface, fallback) {
  if (!surface || surface.mode === "theme") return fallback;
  if (surface.mode === "inherit") return "transparent";
  if (surface.mode === "solid") return surface.color;
  if (surface.mode === "image")
    return surface.image
      ? `url("${surface.image}") ${surface.position || "center"} / ${surface.fit || "cover"} no-repeat`
      : fallback;
  return `linear-gradient(${surface.angle}deg, ${surface.color}, ${surface.secondary}, ${surface.color})`;
}
export function surfaceMode(settings, key) {
  const s = settings.surfaceStyles?.[key];
  const mode = s?.mode === "image" && !s.image ? "theme" : s?.mode || "theme";
  const global = settings.surfaceStyles?.global;
  const hasGlobal =
    global &&
    !["theme", "inherit"].includes(global.mode) &&
    (global.mode !== "image" || !!global.image);
  return key !== "global" && mode === "theme" && hasGlobal ? "inherit" : mode;
}
export function surfaceAttributes(settings) {
  return Object.fromEntries(
    Object.keys(SURFACES).map((key) => [`data-surface-${key}`, surfaceMode(settings, key)]),
  );
}
export function shareSurface(settings, source) {
  return {
    global: { ...source },
    ...Object.fromEntries(
      Object.keys(SURFACES)
        .filter((k) => k !== "global")
        .map((key) => [key, { ...settings.surfaceStyles?.[key], mode: "inherit" }]),
    ),
  };
}
export function appearanceVariables(settings) {
  const a = settings.surfaceStyles || {};
  const pageStyle = surfaceMode(settings, "page") === "inherit" ? a.global : a.page;
  const homeColor = ["solid", "gradient", "animated"].includes(pageStyle?.mode)
    ? readableText(pageStyle.color)
    : "var(--text)";
  return {
    "--home-text": homeColor,
    "--home-mono-filter":
      homeColor === "var(--text)"
        ? "var(--mono-filter,none)"
        : homeColor === "#ffffff"
          ? "invert(1)"
          : "none",
    "--workspace-width": `${settings.sidebarWidth}px`,
    "--shortcut-gap": `${settings.shortcutGap}px`,
    "--widget-opacity": settings.widgetOpacity / 100,
    "--user-frame-width": `${settings.frameWidth}px`,
    ...Object.fromEntries(
      Object.keys(SURFACES).flatMap((key) => [
        [
          `--user-${key}-background`,
          surfaceBackground(
            { ...a[key], mode: surfaceMode(settings, key) },
            ["widget", "menu"].includes(key)
              ? "var(--panel)"
              : key === "frame"
                ? "var(--border)"
                : ["global", "page"].includes(key)
                  ? "var(--bg)"
                  : "var(--chrome)",
          ),
        ],
        [`--user-${key}-duration`, `${a[key]?.speed || 18}s`],
        [`--user-${key}-blur`, `${settings.reduceEffects ? 0 : a[key]?.blur || 0}px`],
        [`--user-${key}-opacity`, (a[key]?.opacity ?? 100) / 100],
        [
          `--user-${key}-tint`,
          (a[key]?.tint ?? (surfaceMode(settings, key) === "inherit" && key !== "page" ? 65 : 0)) /
            100,
        ],
      ]),
    ),
  };
}
