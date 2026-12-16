import { NAVIGATION_LAYOUTS } from "./navigation-layouts.mjs";
// Shared by the first-run editor and the desktop CLI.
export const SETUP_LAYOUTS = [
  {
    id: "classic",
    name: "Clásico",
    detail: "Todo a mano, arriba",
    settings: {
      tabLayout: "horizontal",
      addressPosition: "top",
      tabsBottom: false,
      sidebarMode: "full",
      sidebarPosition: "left",
      focusTabs: false,
    },
  },
  {
    id: "left",
    name: "Vertical izquierda",
    detail: "Más espacio para tus pestañas",
    settings: {
      tabLayout: "vertical",
      tabSide: "left",
      addressPosition: "top",
      tabsBottom: false,
      sidebarMode: "full",
      focusTabs: false,
    },
  },
  {
    id: "right",
    name: "Vertical derecha",
    detail: "Tu espacio, al otro lado",
    settings: {
      tabLayout: "vertical",
      tabSide: "right",
      addressPosition: "top",
      tabsBottom: false,
      sidebarMode: "full",
      focusTabs: false,
    },
  },
  {
    id: "bottom",
    name: "Abajo",
    detail: "Búsqueda y pestañas al pie",
    settings: {
      tabLayout: "horizontal",
      addressPosition: "bottom",
      tabsBottom: true,
      sidebarMode: "rail",
      sidebarPosition: "left",
      focusTabs: false,
    },
  },
  {
    id: "focus",
    name: "Enfoque",
    detail: "Una columna discreta",
    settings: {
      tabLayout: "horizontal",
      addressPosition: "top",
      tabsBottom: false,
      sidebarMode: "edge",
      sidebarPosition: "left",
      focusTabs: true,
    },
  },
  {
    id: "compact",
    name: "Compacto",
    detail: "Controles pequeños, más contenido",
    settings: {
      tabLayout: "horizontal",
      addressPosition: "top",
      tabsBottom: false,
      sidebarMode: "rail",
      sidebarPosition: "left",
      focusTabs: false,
      tabHeight: 28,
      cornerRadius: 8,
    },
  },
];
SETUP_LAYOUTS.push(
  ...NAVIGATION_LAYOUTS.filter((p) =>
    ["left-small", "right-small", "floating", "dock", "notch"].includes(p.id),
  ).map((p) => ({ id: p.id, name: p.name, detail: p.detail, settings: p.settings })),
);
export const FREE_SOFTWARE_NOTICE =
  "Solo software libre bloquea extensiones sin licencia verificada, WARP y motores de IA cuya licencia no se ha verificado. Las páginas web siguen accesibles. No certifica el sistema operativo ni todos los componentes de Chromium.";
export function cleanSetup(input = {}) {
  return {
    setupComplete: input.setupComplete === true,
    freeSoftwareOnly: input.freeSoftwareOnly === true,
  };
}
export function freeSoftwareSettings(settings) {
  return settings.freeSoftwareOnly
    ? { ...settings, sidebar: [], assistantEnabled: false }
    : settings;
}
export function assertSoftwareAction(settings, action) {
  if (!settings.freeSoftwareOnly) return;
  if (
    ["extensions-prepare", "extensions-install", "vpn", "vpn-download", "assistant"].includes(
      action,
    ) ||
    (action.startsWith("molly-") && !["molly-state", "molly-cancel"].includes(action))
  )
    throw Error(
      "Operación bloqueada por Solo software libre: la licencia de este componente no está verificada.",
    );
}
