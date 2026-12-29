import { cleanExperience } from "./experience.mjs";
import { WORKBENCH_DEFAULTS, WORKBENCH_MOD_KEYS, cleanWorkbench } from "./workbench.mjs";
import { APPEARANCE_DEFAULTS, cleanAppearance } from "./appearance.mjs";
import { STUDIO_DEFAULTS, cleanStudio, shaderError } from "./studio.mjs";
import BASE_PERSONALIZATION from "./personalization-defaults.json" with { type: "json" };
import DEFAULT_LINKS from "./default-links.json" with { type: "json" };
const DEFAULT_PERSONALIZATION = {
  ...BASE_PERSONALIZATION,
  ...STUDIO_DEFAULTS,
  ...WORKBENCH_DEFAULTS,
  ...APPEARANCE_DEFAULTS,
  ...cleanExperience({}, cleanImage, DEFAULT_LINKS),
};
const SERVICES = [
  "whatsapp",
  "telegram",
  "discord",
  "messenger",
  "instagram",
  "x",
  "tiktok",
  "spotify",
  "deezer",
  "youtube",
  "chatgpt",
  "gemini",
];
function cleanEngines(value) {
  if (!Array.isArray(value)) return [];
  const seen = new Set(),
    keywords = new Set();
  return value
    .slice(0, 8)
    .filter((e) => {
      if (
        !e ||
        typeof e.id !== "string" ||
        !/^custom-[a-z0-9-]{1,32}$/.test(e.id) ||
        seen.has(e.id) ||
        typeof e.name !== "string" ||
        !e.name.trim() ||
        e.name.length > 40 ||
        typeof e.url !== "string" ||
        e.url.length > 2048 ||
        e.url.split("{searchTerms}").length !== 2
      )
        return false;
      try {
        const u = new URL(e.url.replace("{searchTerms}", "test"));
        if (u.protocol !== "https:" || u.username || u.password) return false;
      } catch {
        return false;
      }
      if (
        e.keyword !== undefined &&
        (!/^[a-z0-9]{1,12}$/.test(e.keyword) || keywords.has(e.keyword))
      )
        return false;
      if (e.keyword) keywords.add(e.keyword);
      seen.add(e.id);
      return true;
    })
    .map((e) => ({
      id: e.id,
      name: e.name.trim(),
      url: e.url,
      ...(e.keyword ? { keyword: e.keyword } : {}),
    }));
}
export function cleanImage(value) {
  // Local raster data only: no SVG, remote fetches, arbitrary files or CSS.
  if (typeof value !== "string" || value.length > 10666700) return "";
  const match = /^data:image\/(png|jpeg|webp|gif);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match || match[2].length % 4 !== 0) return "";
  let bytes;
  try {
    bytes = atob(match[2]);
  } catch {
    return "";
  }
  if (match[1] === "gif" && /^(GIF87a|GIF89a)/.test(bytes)) return value;
  if (match[1] === "png" && bytes.startsWith("\x89PNG\r\n\x1a\n")) return value;
  if (match[1] === "jpeg" && bytes.startsWith("\xff\xd8\xff")) return value;
  if (match[1] === "webp" && bytes.slice(0, 4) === "RIFF" && bytes.slice(8, 12) === "WEBP")
    return value;
  return "";
}
export const SOUND_EVENTS = {
  key: "Teclas",
  click: "Clics",
  tab: "Pestañas",
  notification: "Avisos de Siam",
  window: "Entrada a Siam",
};
export function cleanSoundFiles(value) {
  const result = {};
  if (!value || typeof value !== "object") return result;
  for (const key of ["group", ...Object.keys(SOUND_EVENTS)]) {
    const item = value[key];
    if (!item || typeof item.data !== "string" || item.data.length > 350000) continue;
    const match = /^data:audio\/(wav|mpeg|ogg);base64,([A-Za-z0-9+/]+={0,2})$/.exec(item.data);
    if (!match || match[2].length % 4) continue;
    let bytes;
    try {
      bytes = atob(match[2]);
    } catch {
      continue;
    }
    const valid =
      match[1] === "wav"
        ? bytes.startsWith("RIFF") && bytes.slice(8, 12) === "WAVE"
        : match[1] === "ogg"
          ? bytes.startsWith("OggS")
          : bytes.startsWith("ID3") ||
            (bytes.charCodeAt(0) === 255 && (bytes.charCodeAt(1) & 224) === 224);
    if (valid)
      result[key] = {
        data: item.data,
        name:
          typeof item.name === "string"
            ? item.name.replace(/[\x00-\x1f\x7f]/g, "").slice(0, 80)
            : "Audio",
      };
  }
  return result;
}
function cleanPersonalization(input = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) input = {};
  const choose = (k, allowed) =>
    allowed.includes(input[k]) ? input[k] : DEFAULT_PERSONALIZATION[k];
  const keys = Object.keys(DEFAULT_PERSONALIZATION.shortcuts);
  const shortcuts = input.shortcuts;
  const validKeys =
    shortcuts &&
    keys.every((k) => typeof shortcuts[k] === "string" && /^[a-z]$/.test(shortcuts[k])) &&
    new Set(keys.map((k) => shortcuts[k])).size === keys.length;
  return {
    ...cleanExperience(input, cleanImage, DEFAULT_LINKS),
    ...cleanStudio(input),
    ...cleanWorkbench(input),
    ...cleanAppearance(input, cleanImage),
    accent: choose("accent", ["theme", "violet", "ocean", "rose", "amber"]),
    wallpaper: choose("wallpaper", ["none", "aurora", "mesh", "orbit", "image", "shader"]),
    wallpaperImage: cleanImage(input.wallpaperImage),
    animations: input.animations !== false,
    splash: input.splash === true,
    tabLayout:
      input.tabMode === "tree" ? "vertical" : choose("tabLayout", ["horizontal", "vertical"]),
    groupTabs: input.groupTabs === true,
    dialSize: choose("dialSize", ["small", "medium", "large"]),
    dialFolder: typeof input.dialFolder === "string" ? input.dialFolder.trim().slice(0, 80) : "",
    hiddenDefaultLinks: Array.isArray(input.hiddenDefaultLinks)
      ? [
          ...new Set(
            input.hiddenDefaultLinks.filter((url) =>
              DEFAULT_LINKS.some((link) => link.url === url),
            ),
          ),
        ]
      : [],
    sidebar: Array.isArray(input.sidebar)
      ? [...new Set(input.sidebar.filter((s) => SERVICES.includes(s)))].slice(0, 12)
      : [],
    sidebarSplit: input.sidebarSplit !== false,
    soundMode: input.soundMode === "individual" ? "individual" : "group",
    soundEvents: Object.fromEntries(
      Object.keys(SOUND_EVENTS).map((k) => [k, input.soundEvents?.[k] !== false]),
    ),
    soundFiles: cleanSoundFiles(input.soundFiles),
    soundPack: choose("soundPack", ["off", "soft", "arcade", "glass"]),
    soundVolume: Number.isFinite(input.soundVolume)
      ? Math.max(0, Math.min(50, Math.round(input.soundVolume)))
      : 20,
    customCursor: cleanImage(input.customCursor),
    customFont: cleanFont(input.customFont),
    fontName: typeof input.fontName === "string" ? input.fontName.slice(0, 80) : "",
    clickEffect: choose("clickEffect", ["off", "ring", "stars", "bubbles", "pulse"]),
    customAppIcon: cleanImage(input.customAppIcon),
    cursor: choose("cursor", ["default", "crosshair", "cell"]),
    gestures: input.gestures === true,
    customSearchEngines: cleanEngines(input.customSearchEngines),
    shortcuts: validKeys
      ? Object.fromEntries(keys.map((k) => [k, shortcuts[k]]))
      : { ...DEFAULT_PERSONALIZATION.shortcuts },
  };
}
export { DEFAULT_PERSONALIZATION, cleanPersonalization, cleanEngines };

const MOD_KEYS = [
  ...Object.keys(APPEARANCE_DEFAULTS),
  ...WORKBENCH_MOD_KEYS,
  ...Object.keys(STUDIO_DEFAULTS).filter((k) => k !== "musicName"),
  "theme",
  "accent",
  "wallpaper",
  "wallpaperImage",
  "animations",
  "splash",
  "cursor",
  "customCursor",
  "customFont",
  "fontName",
  "clickEffect",
  "customAppIcon",
  "soundPack",
  "soundVolume",
  "soundMode",
  "soundEvents",
  "soundFiles",
  "dialSize",
];
function cleanThemeMod(value) {
  if (
    value?.format !== "siam-theme" ||
    value.version !== 1 ||
    !value.appearance ||
    typeof value.appearance !== "object" ||
    Array.isArray(value.appearance)
  )
    throw Error("Formato de mod inválido.");
  if (Object.keys(value.appearance).some((k) => !MOD_KEYS.includes(k)))
    throw Error("Solo se admite apariencia: sin scripts, permisos ni opciones de red.");
  if (Object.hasOwn(value.appearance, "shaderSource") && shaderError(value.appearance.shaderSource))
    throw Error(shaderError(value.appearance.shaderSource));
  const clean = cleanPersonalization(value.appearance);
  return Object.fromEntries(
    Object.keys(value.appearance).map((k) => [
      k,
      k === "theme"
        ? ["paper", "dusk", "forest", "sand"].includes(value.appearance.theme)
          ? value.appearance.theme
          : "paper"
        : clean[k],
    ]),
  );
}
export { MOD_KEYS, cleanThemeMod };

export function cleanFont(value) {
  if (typeof value !== "string" || value.length > 1400000) return "";
  const match = /^data:font\/(woff2?|ttf|otf);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match || match[2].length % 4) return "";
  try {
    const bytes = atob(match[2]);
    const signatures = { woff: "wOFF", woff2: "wOF2", otf: "OTTO", ttf: "\x00\x01\x00\x00" };
    return bytes.startsWith(signatures[match[1]]) ? value : "";
  } catch {
    return "";
  }
}
