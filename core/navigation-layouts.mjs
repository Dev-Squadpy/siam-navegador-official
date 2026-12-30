import { runtime } from "./runtime.mjs";
export const NAVIGATION_LAYOUTS = [
  {
    id: "top",
    name: "Arriba · clásico",
    detail: "Direcciones y pestañas arriba, como Chrome",
    settings: {
      tabLayout: "horizontal",
      addressPosition: "top",
      tabsBottom: false,
      toolbarPresentation: "standard",
      sidebarMode: "full",
      focusTabs: false,
    },
  },
  {
    id: "left",
    name: "Izquierda · amplia",
    detail: "Pestañas en una columna ajustable",
    settings: {
      tabLayout: "vertical",
      tabSide: "left",
      addressPosition: "top",
      toolbarPresentation: "standard",
      focusTabs: false,
      tabWidth: 220,
    },
  },
  {
    id: "left-small",
    name: "Izquierda · compacta",
    detail: "Columna que se amplía al enfocar",
    settings: {
      tabLayout: "vertical",
      tabSide: "left",
      addressPosition: "top",
      toolbarPresentation: "standard",
      focusTabs: true,
    },
  },
  {
    id: "right",
    name: "Derecha · amplia",
    detail: "Tu columna en el lado derecho",
    settings: {
      tabLayout: "vertical",
      tabSide: "right",
      addressPosition: "top",
      toolbarPresentation: "standard",
      focusTabs: false,
      tabWidth: 220,
    },
  },
  {
    id: "right-small",
    name: "Derecha · compacta",
    detail: "Pestañas compactas a la derecha",
    settings: {
      tabLayout: "vertical",
      tabSide: "right",
      addressPosition: "top",
      toolbarPresentation: "standard",
      focusTabs: true,
    },
  },
  {
    id: "bottom",
    name: "Abajo",
    detail: "Direcciones y pestañas al alcance del pulgar",
    settings: {
      tabLayout: "horizontal",
      addressPosition: "bottom",
      tabsBottom: true,
      toolbarPresentation: "standard",
      sidebarMode: "rail",
      focusTabs: false,
    },
  },
  {
    id: "floating",
    name: "Barra flotante",
    detail: "Controles redondeados con espacio alrededor",
    settings: {
      tabLayout: "horizontal",
      addressPosition: "top",
      tabsBottom: false,
      toolbarPresentation: "floating",
      focusTabs: false,
    },
  },
  {
    id: "dock",
    name: "Dock inferior",
    detail: "Buscador y controles juntos al pie de la ventana",
    settings: {
      tabLayout: "horizontal",
      addressPosition: "top",
      tabsBottom: false,
      toolbarPresentation: "dock",
      sidebarMode: "rail",
      focusTabs: false,
    },
  },
  {
    id: "notch",
    name: "Notch superior",
    detail: "Buscador en una isla superior, con estado de concentración",
    settings: {
      tabLayout: "horizontal",
      addressPosition: "top",
      tabsBottom: false,
      toolbarPresentation: "notch",
      sidebarMode: "rail",
      focusTabs: false,
    },
  },
];
export function navigationLayout(id) {
  const layout = NAVIGATION_LAYOUTS.find((x) => x.id === id);
  if (!layout) throw Error("Disposición desconocida");
  return { ...layout.settings };
}
export function canSuspend(tab, state, bulk = false) {
  if (!tab) return false;
  const flags =
    Number(tab.id === state.activeId) |
    (!!tab.private << 1) |
    (!!tab.audible << 2) |
    (!!tab.loading << 3) |
    (!!state.splitIds?.includes(tab.id) << 4) |
    (!!tab.pinned << 5) |
    (!!tab.suspended << 6) |
    (!/^https?:/.test(tab.url) << 7);
  const wasm = runtime();
  return wasm ? Boolean(wasm.can_suspend(flags, Number(bulk))) : (flags & (bulk ? 255 : 31)) === 0;
}
export function suspendableTabs(state) {
  return state.tabs.filter((t) => canSuspend(t, state, true));
}
