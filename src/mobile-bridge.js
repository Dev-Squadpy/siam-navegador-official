import engines from "../core/search-engines.json" with { type: "json" };
import { activeIslandPlacement } from "../core/experience.mjs";

export const mobile =
  location.origin === "https://appassets.androidplatform.net" &&
  new URL(location.href).searchParams.get("siam-android") === "1";
let port;
let ready;
const connected = new Promise((resolve) => (ready = resolve));
if (mobile)
  window.addEventListener("message", (event) => {
    if (event.source && event.source !== window) return;
    if (event.data !== "siam-native-port" || event.ports.length !== 1 || port) return;
    port = event.ports[0];
    port.onmessage = ({ data }) => {
      try {
        const message = JSON.parse(data);
        if (message.type === "studio") {
          pending.get(message.request)?.(message);
          return;
        }
        if (
          ["home", "bookmark", "tabs", "new-tab", "activity-ai", "activity-focus"].includes(
            message.type,
          )
        )
          window.dispatchEvent(new CustomEvent("siam-native-result", { detail: message }));
      } catch {}
    };
    ready();
  });
export async function openMobilePage(
  url,
  settings,
  privateMode = false,
  focusDeadline = 0,
  readingStyles = [],
) {
  if (!mobile) return;
  const parsed = new URL(url);
  if (!/^https?:$/.test(parsed.protocol) || parsed.username || parsed.password)
    throw Error("Dirección no permitida.");
  if (!port) {
    let timeout;
    try {
      await Promise.race([
        connected,
        new Promise((_, reject) => {
          timeout = setTimeout(() => reject(Error("No se pudo abrir la página.")), 5000);
        }),
      ]);
    } finally {
      clearTimeout(timeout);
    }
  }
  const island = settings.surfaceStyles?.island;
  const artwork = island?.mode === "inherit" || !island ? settings.surfaceStyles?.global : island;
  const colors = getComputedStyle(document.documentElement);
  port.postMessage(
    JSON.stringify({
      action: "open",
      private: privateMode === true,
      trackTime: !privateMode && !!settings.homeWidgets?.includes("screen"),
      blockDomains: settings.blockTrackers !== false,
      readingStyles: privateMode || settings.freeSoftwareOnly ? [] : readingStyles,
      searchTemplate:
        settings.customSearchEngines?.find((e) => e.id === settings.searchEngine)?.url ||
        (engines[settings.searchEngine] || engines.duckduckgo).url + "{searchTerms}",
      url: parsed.href,
      bottom:
        settings.toolbarPresentation === "dock" ||
        (settings.toolbarPresentation !== "notch" && settings.addressPosition === "bottom"),
      presentation: settings.toolbarPresentation,
      activityPlacement: privateMode ? "off" : activeIslandPlacement(settings),
      islandImage:
        !privateMode && activeIslandPlacement(settings) !== "off" && artwork?.mode === "image"
          ? artwork.image
          : "",
      notchShape: settings.notchShape,
      notchSize: settings.notchSize,
      notchContent: settings.notchContent,
      notchWidgets: settings.notchWidgets?.join(","),
      islandFinish: settings.islandFinish || "ink",
      islandTypeface: settings.islandTypeface || "inherit",
      activityMotion:
        settings.animations &&
        !settings.reduceEffects &&
        !matchMedia("(prefers-reduced-motion: reduce)").matches,
      focusDeadline: privateMode ? 0 : focusDeadline,
      floating: settings.toolbarPresentation !== "standard",
      background: colors.getPropertyValue("--bg").trim(),
      foreground: colors.getPropertyValue("--text").trim(),
    }),
  );
}
async function nativeMessage(message) {
  if (!mobile) throw Error("Esta acción requiere la aplicación Android.");
  if (!port) {
    let timer;
    try {
      await Promise.race([
        connected,
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(Error("No se pudo conectar con Android.")), 5000);
        }),
      ]);
    } finally {
      clearTimeout(timer);
    }
  }
  port.postMessage(JSON.stringify(message));
}
export function mobileIsland() {
  return nativeMessage({ action: "island-window" });
}
export async function openMobileIntegration(id) {
  if (typeof id !== "string" || !/^[a-z-]{1,40}$/.test(id)) throw Error("Servicio no válido.");
  return nativeMessage({ action: "integration", id });
}
export async function saveMobileFile(kind, text) {
  if (!["calendar", "transfer"].includes(kind) || typeof text !== "string" || text.length > 8100000)
    throw Error("Archivo no válido.");
  return nativeMessage({ action: "save-file", kind, text });
}

const pending = new Map();
let counter = 0;
export function overlayIsland(enabled, s) {
  return nativeMessage({
    action: "overlay",
    enabled,
    shape: s.notchShape,
    side: s.activityPlacement === "side",
    mini: s.notchSize === "mini",
    bottom: s.activityPlacement === "bottom",
    motion:
      s.animations !== false &&
      !s.reduceEffects &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches,
  });
}
export async function studioRequest(kind, value = "", model = "") {
  if (!mobile || pending.size >= 8) throw Error("Servicio no disponible");
  const request = ++counter;
  return new Promise((resolve, reject) => {
    const done = () => {
      pending.delete(request);
      clearTimeout(timer);
    };
    const timer = setTimeout(
      () => {
        done();
        reject(Error("Tiempo agotado"));
      },
      kind === "studio-ai" ? 95000 : 18000,
    );
    pending.set(request, (m) => {
      done();
      if (m.error) reject(Error("No se pudo completar la consulta"));
      else resolve(m.value);
    });
    nativeMessage({ action: "studio", request, kind, value, model }).catch((e) => {
      done();
      reject(e);
    });
  });
}
export async function studioFetch(url, opts) {
  if (!mobile) return fetch(url, opts);
  const r = await studioRequest("get", String(url));
  if (opts?.signal?.aborted) throw Error("Cancelado");
  return new Response(r.body, { status: r.status });
}
