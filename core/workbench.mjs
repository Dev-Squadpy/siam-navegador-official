export const WORKBENCH_DEFAULTS = {
  edition: "standard",
  minimalUI: true,
  tabMode: "flat",
  themeMode: "manual",
  dayStart: 7,
  nightStart: 19,
  customAccent: "",
  customBackground: "",
  customForeground: "",
  pageAccent: false,
  sidebarPosition: "left",
  addressPosition: "top",
  tabSide: "left",
  tabsBottom: false,
  cornerRadius: 12,
  tabHeight: 34,
  tabWidth: 198,
  focusTabs: false,
  glassChrome: false,
  toolbarPresentation: "standard",
  reduceEffects: false,
  transitionStyle: "soft",
  forceDarkPages: false,
  protectWebRTC: true,
  secureDNS: "system",
  siteStyles: [],
  blockedDomains: [],
};
export const WORKBENCH_MOD_KEYS = Object.keys(WORKBENCH_DEFAULTS).filter(
  (k) =>
    !["forceDarkPages", "protectWebRTC", "secureDNS", "siteStyles", "blockedDomains"].includes(k),
);
export function hexColor(value) {
  return typeof value === "string" && /^#[a-f\d]{6}$/i.test(value) ? value.toLowerCase() : "";
}
export function cleanSiteCSS(value) {
  if (
    typeof value !== "string" ||
    value.length > 16000 ||
    /[\\@<>]|url\s*\(|image-set\s*\(|expression\s*\(|\/\*|behavior\s*:|-moz-binding|javascript:/i.test(
      value,
    )
  )
    return "";
  return value.trim();
}
export function cleanWorkbench(input = {}) {
  const choice = (key, choices) =>
    choices.includes(input[key]) ? input[key] : WORKBENCH_DEFAULTS[key];
  const number = (key, min, max) =>
    Number.isFinite(input[key])
      ? Math.max(min, Math.min(max, Math.round(input[key])))
      : WORKBENCH_DEFAULTS[key];
  const sites = [];
  if (Array.isArray(input.siteStyles))
    for (const item of input.siteStyles.slice(0, 16)) {
      try {
        const u = new URL(item.origin),
          css = cleanSiteCSS(item.css);
        if (
          ["http:", "https:"].includes(u.protocol) &&
          u.origin === item.origin &&
          css &&
          !sites.some((s) => s.origin === u.origin)
        )
          sites.push({ origin: u.origin, css });
      } catch {}
    }
  return {
    edition: choice("edition", ["standard", "gamer"]),
    minimalUI: input.minimalUI !== false,
    tabMode: choice("tabMode", ["flat", "tree", "accordion"]),
    themeMode: choice("themeMode", ["manual", "system", "schedule"]),
    dayStart: number("dayStart", 0, 23),
    nightStart: number("nightStart", 0, 23),
    customAccent: hexColor(input.customAccent),
    customBackground: hexColor(input.customBackground),
    customForeground: hexColor(input.customForeground),
    pageAccent: input.pageAccent === true,
    sidebarPosition: choice("sidebarPosition", ["left", "right", "bottom"]),
    addressPosition: choice("addressPosition", ["top", "bottom"]),
    tabSide: choice("tabSide", ["left", "right"]),
    tabsBottom: input.tabsBottom === true,
    cornerRadius: number("cornerRadius", 0, 24),
    tabHeight: number("tabHeight", 28, 52),
    tabWidth: number("tabWidth", 120, 280),
    focusTabs: input.focusTabs === true,
    glassChrome: input.glassChrome === true,
    toolbarPresentation: choice("toolbarPresentation", ["standard", "floating", "dock", "notch"]),
    reduceEffects: input.reduceEffects === true,
    transitionStyle: choice("transitionStyle", ["soft", "slide", "instant"]),
    forceDarkPages: input.forceDarkPages === true,
    protectWebRTC: input.protectWebRTC !== false,
    secureDNS: choice("secureDNS", ["system", "cloudflare", "quad9"]),
    siteStyles: sites,
    blockedDomains: Array.isArray(input.blockedDomains)
      ? [
          ...new Set(
            input.blockedDomains.filter(
              (v) =>
                typeof v === "string" &&
                /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(v),
            ),
          ),
        ].slice(0, 128)
      : [],
  };
}
export function resolveTheme(settings, darkSystem = false, hour = new Date().getHours()) {
  if (settings.themeMode === "system") return darkSystem ? "dusk" : "paper";
  if (settings.themeMode === "schedule") {
    const { dayStart: day, nightStart: night } = settings;
    const light =
      day < night ? hour >= day && hour < night : day > night ? hour >= day || hour < night : false;
    return light ? "paper" : "dusk";
  }
  return settings.theme;
}
export const LAYOUT_PRESETS = [
  {
    id: "studio",
    name: "Siam Studio",
    description: "Flexible · color y paneles",
    settings: {
      edition: "standard",
      theme: "dusk",
      accent: "violet",
      customAccent: "",
      customBackground: "",
      customForeground: "",
      tabLayout: "horizontal",
      tabsBottom: false,
      tabSide: "left",
      sidebarPosition: "left",
      addressPosition: "top",
      cornerRadius: 12,
      glassChrome: false,
      focusTabs: false,
      animations: true,
      transitionStyle: "soft",
    },
  },
  {
    id: "flow",
    name: "Flow",
    description: "Vertical · suave y despejado",
    settings: {
      edition: "standard",
      theme: "dusk",
      accent: "ocean",
      customAccent: "",
      customBackground: "",
      customForeground: "",
      tabLayout: "vertical",
      tabsBottom: false,
      tabSide: "left",
      sidebarPosition: "right",
      addressPosition: "top",
      cornerRadius: 20,
      glassChrome: true,
      focusTabs: true,
      animations: true,
      transitionStyle: "slide",
    },
  },
  {
    id: "glass",
    name: "Crystal",
    description: "Luz · bordes delicados",
    settings: {
      edition: "standard",
      theme: "paper",
      accent: "ocean",
      customAccent: "",
      customBackground: "",
      customForeground: "",
      tabLayout: "horizontal",
      tabsBottom: false,
      sidebarPosition: "right",
      addressPosition: "top",
      cornerRadius: 18,
      glassChrome: true,
      focusTabs: false,
      animations: true,
      transitionStyle: "soft",
    },
  },
  {
    id: "gamer",
    name: "Siam GX",
    description: "Neón · sonido y movimiento",
    settings: {
      edition: "gamer",
      theme: "dusk",
      accent: "violet",
      customAccent: "#b5ff69",
      customBackground: "#11131b",
      customForeground: "#f1f2f8",
      tabLayout: "vertical",
      tabsBottom: false,
      tabSide: "left",
      sidebarPosition: "left",
      addressPosition: "top",
      cornerRadius: 6,
      glassChrome: false,
      focusTabs: false,
      wallpaper: "none",
      soundPack: "arcade",
      soundVolume: 20,
      animations: true,
      transitionStyle: "slide",
    },
  },
];
