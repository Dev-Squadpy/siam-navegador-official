import { cleanLink } from "../core/shields.mjs";
import { shortcutURL } from "../core/experience.mjs";
import { sessionVisit, sessionMove } from "../core/session-navigation.mjs";
import { snapshotTabs } from "../core/tab-sessions.mjs";
import { localWebURL, cleanOrganizer } from "../core/organizer.mjs";
import { MOD_KEYS, cleanPersonalization } from "../core/personalization.mjs";
import personalizationDefaults from "../core/personalization-defaults.json";
import searchEngines from "../core/search-engines.json";
import { sessionTime, mobileShield } from "./studio-session.js";
import { stylesFor } from "../core/mobile-styles.mjs";
import { mobile, openMobilePage as nativePage, studioRequest } from "./mobile-bridge.js";
export { mobile } from "./mobile-bridge.js";
import { cleanSetup, freeSoftwareSettings, assertSoftwareAction } from "../core/setup.mjs";
const defaults = {
  ...personalizationDefaults,
  theme: "paper",
  searchEngine: "duckduckgo",
  mode: "balanced",
  blockTrackers: true,
  cleanLinks: true,
  assistantEnabled: false,
  model: "llama3.2",
  compact: false,
  restoreTabs: false,
  historyDays: 0,
  ...cleanSetup(),
};
const cleanWebHistory = (rows, days) =>
  (Array.isArray(rows) && days ? rows : [])
    .filter(
      (r) =>
        localWebURL(r?.url) &&
        Number.isFinite(r.visitedAt) &&
        r.visitedAt <= Date.now() &&
        r.visitedAt > Date.now() - days * 86400000,
    )
    .sort((a, b) => b.visitedAt - a.visitedAt)
    .slice(0, 2000)
    .map((r) => ({
      url: localWebURL(r.url),
      title: String(r.title || r.url).slice(0, 200),
      visitedAt: r.visitedAt,
    }));
const makeTab = (privateMode = false) => ({
  id: crypto.randomUUID(),
  title: privateMode ? "Pestaña privada" : "Nueva pestaña",
  url: "bruma://inicio",
  private: privateMode,
  blocked: 0,
  loading: false,
  trail: ["bruma://inicio"],
  trailAt: 0,
  canBack: false,
  canForward: false,
});
let spaces = [{ id: "default", name: "Personal", theme: "paper" }];
try {
  const list = JSON.parse(localStorage.getItem("siam-spaces") || "[]");
  spaces.push(
    ...list
      .filter(
        (i) =>
          /^[a-f0-9-]{36}$/.test(i.id || "") &&
          typeof i.name === "string" &&
          i.name.length <= 80 &&
          ["paper", "dusk", "forest", "sand"].includes(i.theme),
      )
      .slice(0, 20),
  );
} catch {}
const requestedSpace = new URL(location.href).searchParams.get("space");
const identity = spaces.find((i) => i.id === requestedSpace) || spaces[0];
const storageKey = identity.id === "default" ? "bruma-preferences" : `siam-space-${identity.id}`;
const appleHost = location.protocol === "siam-ui:" && location.hostname === "home";
function openMobilePage(url, settings, locked, deadline) {
  if (appleHost) {
    const target = new URL(url);
    if (locked || target.protocol !== "https:" || target.username || target.password)
      throw Error("Esta vista previa admite páginas HTTPS normales.");
    location.assign(target.href);
    return;
  }
  return nativePage(url, settings, locked, deadline, stylesFor(identity.id, settings, locked));
}
function profileStore(key, payload) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("siam-large-profiles", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("profiles");
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction("profiles", payload === undefined ? "readonly" : "readwrite");
      const store = tx.objectStore("profiles");
      const op = payload === undefined ? store.get(key) : store.put(payload, key);
      tx.oncomplete = () => {
        db.close();
        resolve(op.result);
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error);
      };
    };
  });
}
async function saveProfile(key, data) {
  const raw = JSON.stringify(data);
  if (raw.length > 1800000 || localStorage.getItem(key) === "@indexed") {
    await profileStore(key, raw);
    localStorage.setItem(key, "@indexed");
  } else localStorage.setItem(key, raw);
}
let saved = {};
try {
  const raw = localStorage.getItem(storageKey);
  if (raw === "@indexed") saved = JSON.parse(await profileStore(storageKey));
  else saved = JSON.parse(raw || "{}");
} catch (error) {
  if (localStorage.getItem(storageKey) === "@indexed") throw error;
}
let state = {
  identity,
  identities: spaces,
  settings: freeSoftwareSettings({
    ...defaults,
    ...saved.settings,
    ...cleanPersonalization(saved.settings),
    ...cleanSetup({
      ...saved.settings,
      setupComplete: saved.settings ? saved.settings.setupComplete !== false : !mobile,
    }),
  }),
  bookmarks: saved.bookmarks || [],
  history: cleanWebHistory(saved.history, saved.settings?.historyDays || 0),
  recentlyClosed: [],
  agentsPaused: false,
  organizer: cleanOrganizer(saved.organizer),
  tabs: [makeTab()],
  activeId: "",
};
state.activeId = state.tabs[0].id;
const listeners = new Set();
export const desktop = !!window.bruma;
export const subscribe = (callback) =>
  desktop
    ? window.bruma.subscribe(callback)
    : (listeners.add(callback), () => listeners.delete(callback));
export async function invoke(action, data) {
  if (!desktop) assertSoftwareAction(state.settings, action);
  if (desktop) return window.bruma.invoke(action, data);
  if (mobile && ["studio-ai", "studio-stats", "studio-models"].includes(action)) {
    if (
      state.tabs.find((t) => t.id === state.activeId)?.private ||
      state.managed ||
      state.tor?.enabled
    )
      throw Error("Perfil restringido");
    if (
      action !== "studio-stats" &&
      (!state.settings.assistantEnabled || state.settings.freeSoftwareOnly)
    )
      throw Error("Activa la IA local en Agent Lab");
    return studioRequest(action, data || "", state.settings.model || "llama3.2");
  }
  const tab = state.tabs.find((t) => t.id === state.activeId);
  if (["bounds", "overlay", "reload"].includes(action)) return null;
  const previous = structuredClone(state);
  switch (action) {
    case "import-browser-cancel":
      return true;
    case "clear-history":
      state.history = [];
      break;
    case "import-browser-apply-web": {
      if (tab.private) throw Error("Importa desde una pestaña normal");
      if (!Array.isArray(data?.rows) || data.rows.length > 15000)
        throw Error("Selección no válida");
      const newBookmarks = [...state.bookmarks];
      const newHistory = [...state.history];
      for (const r of data.rows) {
        const url = localWebURL(r?.url);
        if (!url) continue;
        if (
          r.kind === "bookmark" &&
          !newBookmarks.some(
            (b) => b.url === url && b.folder === String(r.folder || "").slice(0, 80),
          )
        )
          newBookmarks.push({
            id: crypto.randomUUID(),
            url,
            title: String(r.title || url).slice(0, 200),
            folder: String(r.folder || "").slice(0, 80),
          });
        if (r.kind === "history") {
          if (!data.enableHistory) throw Error("Confirma la importación del historial");
          newHistory.push({
            url,
            title: String(r.title || url).slice(0, 200),
            visitedAt: r.visitedAt,
          });
        }
      }
      if (newBookmarks.length > 5000) throw Error("Máximo 5000 marcadores");
      state.bookmarks = newBookmarks;
      if (data.enableHistory) state.settings.historyDays = state.settings.historyDays || 90;
      state.history = cleanWebHistory(newHistory, state.settings.historyDays);
      break;
    }
    case "refresh-identities": {
      let list = [];
      try {
        list = JSON.parse(localStorage.getItem("siam-spaces") || "[]");
      } catch {
        throw Error("No se pudo leer la lista de espacios");
      }
      spaces = [
        spaces[0],
        ...(Array.isArray(list) ? list : [])
          .filter(
            (i) =>
              /^[a-f0-9-]{36}$/.test(i.id || "") &&
              typeof i.name === "string" &&
              i.name.length <= 80 &&
              ["paper", "dusk", "forest", "sand"].includes(i.theme),
          )
          .slice(0, 20),
      ];
      state.identities = spaces;
      break;
    }
    case "create-identity": {
      if (spaces.length >= 21) throw Error("Máximo 20 espacios adicionales");
      const name = String(data?.name || "").trim();
      if (!name || name.length > 80 || /[\x00-\x1f]/.test(name))
        throw Error("Nombre de espacio no válido");
      const item = {
        id: crypto.randomUUID(),
        name,
        theme: data.sameAppearance
          ? state.settings.theme
          : ["paper", "dusk", "forest", "sand"].includes(data.theme)
            ? data.theme
            : "paper",
      };
      const appearance = data.sameAppearance
        ? Object.fromEntries(MOD_KEYS.map((k) => [k, state.settings[k]]))
        : {};
      await saveProfile(`siam-space-${item.id}`, {
        settings: { ...appearance, theme: item.theme },
      });
      spaces = [...spaces, item];
      localStorage.setItem("siam-spaces", JSON.stringify(spaces.slice(1)));
      state.identities = spaces;
      break;
    }
    case "open-identity": {
      if (!spaces.some((i) => i.id === data)) throw Error("Espacio desconocido");
      const url = new URL(location.href);
      url.searchParams.set("space", data);
      location.assign(url.href);
      return null;
    }
    case "state":
      return structuredClone(state);
    case "save-session":
      if (tab.private) throw Error("Abre una pestaña normal.");
      if (state.organizer.sessions.length >= 20) throw Error("Máximo 20 sesiones.");
      state.organizer.sessions.unshift(snapshotTabs(data, state.tabs, state.activeId, []));
      break;
    case "restore-session": {
      const saved = state.organizer.sessions.find((s) => s.id === data);
      if (!saved || tab.private) throw Error("Sesión no disponible.");
      const restored = saved.tabs.map((r) => ({ ...makeTab(), ...r }));
      for (let i = 0; i < restored.length; i++)
        restored[i].parentId = restored[saved.tabs[i].parentIndex]?.id;
      state.tabs.push(...restored);
      state.activeId = restored[saved.active].id;
      break;
    }
    case "delete-session":
      state.organizer.sessions = state.organizer.sessions.filter((s) => s.id !== data);
      break;
    case "reopen-tab": {
      const next = data ? state.recentlyClosed.find((t) => t.id === data) : state.recentlyClosed[0];
      if (!next) throw Error("No hay pestañas cerradas.");
      state.recentlyClosed = state.recentlyClosed.filter((t) => t !== next);
      const restored = { ...next, id: crypto.randomUUID() };
      state.tabs.push(restored);
      state.activeId = restored.id;
      break;
    }
    case "cycle-tab": {
      const i = state.tabs.findIndex((t) => t.id === state.activeId);
      state.activeId = state.tabs[(i + data + state.tabs.length) % state.tabs.length].id;
      break;
    }
    case "periodic-reload":
    case "suspend-tab":
      throw Error("Requiere el navegador de escritorio.");
    case "organizer":
      state.organizer = cleanOrganizer({ ...state.organizer, ...data });
      break;
    case "export-personal-data":
      return {
        format: "siam-personal",
        version: 1,
        bookmarks: state.bookmarks,
        organizer: state.organizer,
      };
    case "import-personal-data":
      throw Error("Importa la copia desde el navegador de escritorio.");
    case "tool":
    case "refresh-feed":
    case "run-chain":
    case "tab-menu":
    case "tile-tabs":
      throw Error("Esta herramienta requiere el navegador de escritorio.");
    case "tab-properties": {
      const t = state.tabs.find((t) => t.id === data?.id);
      if (t) {
        if (typeof data.pinned === "boolean") t.pinned = data.pinned;
        if (typeof data.group === "string") t.group = data.group.trim().slice(0, 40);
      }
      break;
    }

    case "new-tab": {
      if (data?.private && !mobile)
        throw Error("El modo privado real requiere Siam para Windows o Android.");
      const next = makeTab(data?.private);
      state.tabs.push(next);
      state.activeId = next.id;
      break;
    }
    case "activate": {
      const target = state.tabs.find((t) => t.id === data);
      if (!target) throw Error("Pestaña desconocida");
      if ((mobile || appleHost) && /^https?:/.test(target.url))
        await openMobilePage(
          target.url,
          state.settings,
          target.private,
          state.organizer.focus.deadline,
        );
      state.activeId = data;
      break;
    }
    case "back":
    case "forward": {
      const moved = structuredClone(tab);
      const url = sessionMove(moved, action === "back" ? -1 : 1);
      if (!url) break;
      if ((mobile || appleHost) && /^https?:/.test(url))
        await openMobilePage(url, state.settings, tab.private, state.organizer.focus.deadline);
      Object.assign(tab, moved);
      break;
    }
    case "native-location":
      if (!tab.private && localWebURL(data?.url)) {
        const title = String(data.title || data.url).slice(0, 200);
        sessionVisit(tab, data.url, title);
        if (mobile && state.settings.historyDays && !state.tor?.enabled)
          state.history.unshift({ title, url: data.url, visitedAt: Date.now() });
      }
      break;
    case "close-tab":
      if (state.tabs.find((t) => t.id === data)?.pinned)
        throw Error("Desfija la pestaña antes de cerrarla.");
      if (!tab.private && tab.id === data && /^https?:/.test(tab.url))
        state.recentlyClosed = [structuredClone(tab), ...state.recentlyClosed].slice(0, 20);
      state.tabs = state.tabs.filter((t) => t.id !== data);
      if (!state.tabs.length) state.tabs = [makeTab()];
      if (state.activeId === data) state.activeId = state.tabs.at(-1).id;
      break;
    case "navigate": {
      const raw = String(data).trim();
      if (!raw || raw === "bruma://inicio") {
        sessionVisit(tab, "bruma://inicio");
        break;
      }
      if (/^(javascript|data|file|vbscript):/i.test(raw))
        throw new Error("Solo se permiten direcciones HTTP y HTTPS.");
      const alias = /^([a-z0-9]{1,12})\s+(.+)$/is.exec(raw);
      const keyword =
        alias &&
        state.settings.customSearchEngines.find((e) => e.keyword === alias[1].toLowerCase());
      const custom = state.settings.customSearchEngines?.find(
        (e) => e.id === state.settings.searchEngine,
      );
      const url = /^https?:\/\//i.test(raw)
        ? raw
        : /^[\w.-]+\.[\w.-]+\S*$/.test(raw)
          ? `https://${raw}`
          : keyword
            ? keyword.url.replace("{searchTerms}", encodeURIComponent(alias[2]))
            : custom
              ? custom.url.replace("{searchTerms}", encodeURIComponent(raw))
              : `${(searchEngines[state.settings.searchEngine] || searchEngines.duckduckgo).url}${encodeURIComponent(raw)}`;
      const parsed = new URL(state.settings.cleanLinks !== false ? cleanLink(url) : url);
      if (!["http:", "https:"].includes(parsed.protocol) || parsed.username || parsed.password)
        throw new Error("Solo se permiten direcciones HTTP y HTTPS sin credenciales.");
      if (mobile || appleHost)
        await openMobilePage(
          parsed.href,
          state.settings,
          tab.private,
          state.organizer.focus.deadline,
        );
      sessionVisit(tab, parsed.href, new URL(url).hostname);
      break;
    }
    case "home":
      sessionVisit(tab, "bruma://inicio");
      break;
    case "settings":
      if (
        data.searchEngine &&
        !Object.hasOwn(searchEngines, data.searchEngine) &&
        !(data.customSearchEngines || state.settings.customSearchEngines).some(
          (e) => e.id === data.searchEngine,
        )
      )
        throw Error("Buscador inválido.");
      state.settings = freeSoftwareSettings({
        ...state.settings,
        ...data,
        ...cleanPersonalization({ ...state.settings, ...data }),
        ...cleanSetup({ ...state.settings, ...data }),
      });
      if (
        !Object.hasOwn(searchEngines, state.settings.searchEngine) &&
        !state.settings.customSearchEngines.some((e) => e.id === state.settings.searchEngine)
      )
        state.settings.searchEngine = "duckduckgo";
      break;
    case "bookmark": {
      const url = data?.url || tab.url;
      if (url === "bruma://inicio") throw new Error("Abre una página para guardarla.");
      if (!/^https?:\/\//.test(url)) throw new Error("Dirección inválida.");
      if (!state.bookmarks.some((b) => b.url === url))
        state.bookmarks.push({
          id: crypto.randomUUID(),
          url,
          title: data?.title || tab.title,
          folder: String(data?.folder || "")
            .trim()
            .slice(0, 80),
        });
      break;
    }
    case "edit-bookmark": {
      const bookmark = state.bookmarks.find((b) => b.id === data?.id);
      const url = shortcutURL(data?.url),
        title = String(data?.title || "")
          .trim()
          .slice(0, 200);
      if (tab.private || !bookmark || !url || !title) throw Error("Acceso no válido");
      Object.assign(bookmark, { url, title });
      delete bookmark.favicon;
      break;
    }
    case "reorder-bookmark": {
      const i = state.bookmarks.findIndex((b) => b.id === data?.id),
        j = i + (data?.direction === "up" ? -1 : 1);
      if (
        i >= 0 &&
        j >= 0 &&
        j < state.bookmarks.length &&
        ["up", "down"].includes(data?.direction)
      )
        [state.bookmarks[i], state.bookmarks[j]] = [state.bookmarks[j], state.bookmarks[i]];
      break;
    }
    case "move-bookmark": {
      const bookmark = state.bookmarks.find((b) => b.id === data?.id);
      if (!bookmark) throw new Error("Marcador inválido.");
      bookmark.folder = String(data.folder || "")
        .trim()
        .slice(0, 80);
      break;
    }
    case "remove-bookmark":
      state.bookmarks = state.bookmarks.filter((b) => b.id !== data);
      break;
    case "clear-data":
      state.history = [];
      state.recentlyClosed = [];
      state.tabs = [makeTab()];
      state.activeId = state.tabs[0].id;
      break;
    case "assistant":
    case "network":
      throw new Error("Esta función está disponible en la aplicación de escritorio.");
    case "bounds":
    case "overlay":
    case "reload":
      break;
    default:
      throw new Error("Acción no disponible.");
  }
  state.history = cleanWebHistory(state.history, state.settings.historyDays);
  try {
    await saveProfile(storageKey, {
      settings: state.settings,
      bookmarks: state.bookmarks,
      organizer: state.organizer,
      history: state.history,
    });
  } catch {
    state = previous;
    throw Error("No hay espacio local suficiente; usa archivos de menor tamaño o elimina datos");
  }
  const next = structuredClone(state);
  listeners.forEach((listener) => listener(next));
  return next;
}
if (mobile)
  window.addEventListener("siam-native-result", async ({ detail }) => {
    try {
      if (detail.privateClosed && state.tabs.find((t) => t.id === state.activeId)?.private)
        await invoke("close-tab", state.activeId);
      if (detail.url && !detail.privateClosed && localWebURL(detail.url)) {
        mobileShield.blocked += Math.max(0, Number(detail.blocked) || 0);
        if (state.settings.homeWidgets.includes("screen"))
          for (const [host, ms] of Object.entries(detail.visits || {})) {
            if (host.length <= 253 && Number.isSafeInteger(ms) && ms >= 0)
              sessionTime.set(host, (sessionTime.get(host) || 0) + ms);
          }
      }
      if (detail.url && detail.type !== "bookmark" && !detail.privateClosed)
        await invoke("native-location", detail);
      if (detail.type === "bookmark")
        await invoke("bookmark", { url: detail.url, title: detail.title });
      if (detail.type === "activity-ai" || detail.type === "activity-focus") {
        if (!detail.privateClosed) window.dispatchEvent(new Event("siam-" + detail.type));
        return;
      }
      await invoke("home");
      if (detail.type === "tabs") window.dispatchEvent(new Event("siam-show-tabs"));
      if (detail.type === "new-tab") await invoke("new-tab");
    } catch {}
  });
