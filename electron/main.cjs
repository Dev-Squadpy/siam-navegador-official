const { canSuspend } = require("../core/navigation-layouts.mjs");
const { readSystemMedia } = require("./system-media.cjs");
const { shortcutURL } = require("../core/experience.mjs");
const {
  app,
  BrowserWindow,
  WebContentsView,
  ipcMain,
  session,
  Menu,
  dialog,
  shell,
  nativeImage,
  safeStorage,
  clipboard,
} = require("electron");
const { createFavicons } = require("./favicons.cjs");
const { SETUP_LAYOUTS, assertSoftwareAction } = require("../core/setup.mjs");
const { cleanSiteCSS, hexColor } = require("../core/workbench.mjs");
const { createVPN, DOWNLOAD_URL } = require("../core/vpn.cjs");
const vpn = createVPN();
const { cleanLink, privateHeaders } = require("../core/shields.mjs");
const { createActions } = require("../core/actions.cjs");
const { parsePolicy, permitsURL, managedSettings } = require("../core/policy.cjs");
const {
  identityPath,
  readIdentity,
  listIdentities,
  createIdentity,
  splitBounds,
} = require("../core/identities.cjs");
const { spawn } = require("node:child_process");
const { torOptions, proxyConfig, hardenTor, startTor } = require("../core/tor.cjs");
const fsSync = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const fs = require("node:fs/promises");
const crypto = require("node:crypto");
const dns = require("node:dns/promises");
const { DEFAULT_SETTINGS, navigationTarget, cleanSettings } = require("../core/browser.cjs");
const {
  cleanProfile,
  cleanHistory,
  rememberVisit,
  normalTabs,
  folderName,
} = require("../core/profile.cjs");
const {
  PERMISSIONS,
  siteOrigin,
  secureOrigin,
  cleanPermissions,
  permissionAllowed,
} = require("../core/permissions.cjs");
const {
  loadBundledBlocker,
  fallbackBlocker,
  cleanExceptions,
  shouldBlock,
} = require("../core/blocker.cjs");
const { createBrowserTools } = require("./browser-tools.cjs");
const { createDownloads } = require("./downloads.cjs");
const { createMedia } = require("./media.cjs");
const { createResearchEngine } = require("../core/research-engine.cjs");
const research = createResearchEngine();

// Keep local development data in an ignored directory. BRUMA_DATA_DIR can select another profile.
if (process.env.BRUMA_DATA_DIR) app.setPath("userData", path.resolve(process.env.BRUMA_DATA_DIR));
else if (!app.isPackaged) app.setPath("userData", path.join(__dirname, "../.bruma-profile"));
else app.setPath("userData", path.join(app.getPath("appData"), "bruma-browser"));
// Keep the 0.7 packaged profile location when the visible application name changes to Siam.
const policyArgument = process.argv.find((a) => a.startsWith("--siam-policy="))?.slice(14);
if (policyArgument) process.env.BRUMA_POLICY_FILE = path.resolve(policyArgument);
const profileRoot = app.getPath("userData");
const identityId =
  process.argv
    .find((arg) => arg.startsWith("--bruma-profile="))
    ?.slice("--bruma-profile=".length) || "default";
if (identityId !== "default") app.setPath("userData", identityPath(profileRoot, identityId));
const tor = torOptions(process.argv);
const torShutdown = new AbortController();
let torProcess,
  torBusy = false;
const torState = {
  enabled: tor.enabled,
  source: tor.source,
  port: tor.port,
  status: tor.enabled ? "blocked" : "off",
  progress: 0,
  verifiedAt: null,
  message: "",
};
let torDirectory;
if (tor.enabled) {
  hardenTor(app.commandLine, tor.port);
  torDirectory = fsSync.mkdtempSync(path.join(os.tmpdir(), "bruma-tor-"));
  app.setPath("userData", torDirectory);
}
let identity = { id: "default", name: "Principal", theme: "dusk" },
  identities = [identity];
let splitIds = null;
const recentlyClosed = [];
let lastAgentRead = null;
const ownsProfile = app.requestSingleInstanceLock();
if (!ownsProfile) app.quit();
app.on("second-instance", (_event, argv) => {
  if (window) {
    window.restore();
    window.show();
    window.focus();
    const target = argv.find((a) => a.startsWith("--siam-url="))?.slice(11);
    if (target && /^https?:\/\//i.test(target) && permitsURL(policy, target)) {
      const next = newTab();
      navigate(next, target);
      emit();
    }
  }
});
let window,
  settings = { ...DEFAULT_SETTINGS },
  organizer = require("../core/organizer.mjs").cleanOrganizer(),
  bookmarks = [],
  history = [],
  permissions = Object.create(null),
  policy = null,
  blockingExceptions = [],
  trackerBlocker = fallbackBlocker(),
  storageError = "",
  profileReadable = true,
  tabs = [],
  activeId;
let bounds = { x: 238, y: 110, width: 900, height: 600 },
  overlay = false,
  writes = Promise.resolve();
let findResult = null;
const views = new Map(),
  sessions = new Set(),
  privatePermissions = new Map(),
  privateBlockingExceptions = new Map();
const favicons = createFavicons({
  BrowserWindow,
  nativeImage,
  session,
  allowed: (tab, pageURL, url) => {
    const origin = siteOrigin(pageURL);
    const excepted = tab.private
      ? privateBlockingExceptions.get(tab.id)?.has(origin)
      : blockingExceptions.includes(origin);
    return (
      (!tor.enabled || torState.status === "ready") &&
      permitsURL(policy, url) &&
      !(
        settings.blockTrackers &&
        !excepted &&
        settings.blockedDomains.some((domain) => {
          const host = new URL(url).hostname;
          return host === domain || host.endsWith(`.${domain}`);
        })
      ) &&
      !shouldBlock({
        blocker: trackerBlocker,
        url,
        sourceUrl: pageURL,
        topUrl: pageURL,
        type: "image",
        enabled: settings.blockTrackers,
        excepted,
        minimal: settings.mode === "minimal",
      })
    );
  },
  changed: (tab, url, favicon) => {
    if (!tab.private && !tor.enabled) {
      for (const entry of [...bookmarks, ...history])
        if (entry.url === url) {
          if (favicon) entry.favicon = favicon;
          else delete entry.favicon;
        }
      // Persist only bookmarked/opt-in history icons. A cache must not enable browsing history.
      if (bookmarks.some((b) => b.url === url) || history.some((h) => h.url === url)) saveSoon();
    }
    emit();
  },
});
const media = createMedia({
  dialog,
  getWindow: () => window,
  getDirectory: () => app.getPath("downloads"),
  getToolsDirectory: () => path.join(app.getPath("userData"), "media-tools"),
  changed: () => emit(),
  guard: (remote) => {
    const current = tabs.find((t) => t.id === activeId);
    if (tor.enabled || current?.private || policy?.downloads === false)
      throw Error("Usa el taller desde una pestaña normal con descargas permitidas.");
    if (remote && policy)
      throw Error("Los motores externos de descarga están desactivados en perfiles administrados.");
  },
  fetcher: async (url, options) => {
    const ses = session.fromPartition("siam-media-installer", { cache: false });
    if (process.env.HTTPS_PROXY || process.env.HTTP_PROXY)
      await ses.setProxy({ proxyRules: process.env.HTTPS_PROXY || process.env.HTTP_PROXY });
    return ses.fetch(url, options);
  },
});
const downloads = createDownloads({
  dialog,
  getWindow: () => window,
  getDirectory: () => app.getPath("downloads"),
  onChange: () => emit(),
  getCapture: () => media.captureEnabled(),
  offerConversion: (name, size) => {
    if (
      tor.enabled ||
      policy ||
      size > 2 * 1024 ** 3 ||
      !/\.(mp4|webm|mov|mkv|mp3|wav|ogg|m4a|png|jpe?g|webp|pdf)$/i.test(name)
    )
      return "save";
    const choice = dialog.showMessageBoxSync(window, {
      type: "question",
      message: "Descargar " + name,
      detail: "Puedes guardar el original o abrirlo en el convertidor de Siam.",
      buttons: ["Guardar original", "Convertir", "Cancelar"],
      defaultId: 0,
      cancelId: 2,
      noLink: true,
    });
    return ["save", "convert", "cancel"][choice];
  },
  stageSource: (filename, name) => media.add(filename, true, name),
});
const browserTools = createBrowserTools({
  getWindow: () => window,
  getTab: () => tabs.find((t) => t.id === activeId),
  getTabs: () => tabs,
  getViews: () => views,
  getPolicy: () => policy,
  getShortcuts: () => settings.shortcuts,
  isTor: () => tor.enabled,
  command,
  notice: (message) => window?.webContents.send("bruma:notice", message),
  relayout: () => layout(),
  onFind: (result) => {
    findResult = result;
    emit();
  },
});
let clipboardSecret = "",
  clipboardTimer;
const clearSecretClipboard = () => {
  clearTimeout(clipboardTimer);
  if (clipboardSecret && clipboard.readText() === clipboardSecret) clipboard.clear();
  clipboardSecret = "";
};
const vault = require("../core/vault.cjs").createVault({
  read: () => fs.readFile(path.join(app.getPath("userData"), "vault.json"), "utf8"),
  write: async (data) => {
    const file = path.join(app.getPath("userData"), "vault.json");
    await fs.mkdir(app.getPath("userData"), { recursive: true, mode: 0o700 });
    await fs.writeFile(file + ".tmp", data, { mode: 0o600 });
    await fs.rename(file + ".tmp", file);
  },
  storage: safeStorage,
  onLock: () => {
    clearSecretClipboard();
    if (window && !window.isDestroyed()) emit();
  },
});
const extensions = require("../core/extensions.cjs").createExtensions({
  root: path.join(app.getPath("userData"), "local-extensions"),
  getSession: () => {
    const ses = session.fromPartition("persist:bruma-web");
    configureSession(ses);
    return ses;
  },
  pickDirectory: async () => {
    const r = await dialog.showOpenDialog(window, {
      title: "Elegir extensión de contenido desempaquetada",
      properties: ["openDirectory"],
    });
    return r.canceled ? null : r.filePaths[0];
  },
});
const share = require("../core/share.cjs").createShare({
  changed: () => emit(),
  getFrame: async (scope, id) => {
    const t = scope === "tab" ? tabs.find((t) => t.id === id) : tabs.find((t) => t.id === activeId),
      view = t && views.get(t.id),
      wc = view?.webContents;
    if (
      tor.enabled ||
      overlay ||
      !t ||
      t.private ||
      t.loading ||
      t.suspended ||
      (scope === "browser" && tabs.some((other) => other.private)) ||
      !wc ||
      wc.isDestroyed() ||
      (policy && !policy.features.sharing)
    )
      throw Error("Compartir está pausado.");
    const captureEpoch = t.documentEpoch || 0;
    const captureURL = t.url;
    let image =
      scope === "browser"
        ? await window.capturePage()
        : await wc.capturePage(undefined, { stayHidden: true, stayAwake: true });
    if (
      overlay ||
      tor.enabled ||
      t.private ||
      t.loading ||
      (t.documentEpoch || 0) !== captureEpoch ||
      t.url !== captureURL ||
      (scope === "browser" && (activeId !== t.id || tabs.some((other) => other.private)))
    )
      throw Error("La vista cambió durante la captura.");
    if (image.isEmpty()) throw Error("No hay imagen.");
    if (image.getSize().width > 1600) image = image.resize({ width: 1600 });
    const b = view.getBounds(),
      dimensions = scope === "browser" ? window.getContentSize() : [b.width, b.height];
    return {
      bytes: image.toJPEG(70),
      context: {
        tabId: t.id,
        url: t.url,
        epoch: t.documentEpoch || 0,
        scope,
        width: dimensions[0],
        height: dimensions[1],
        bounds: b,
      },
    };
  },
  applyControl: async (context, action) => {
    const t = tabs.find((t) => t.id === context.tabId),
      view = t && views.get(t.id),
      wc = view?.webContents;
    if (
      tor.enabled ||
      overlay ||
      !t ||
      t.private ||
      t.loading ||
      activeId !== t.id ||
      t.url !== context.url ||
      (t.documentEpoch || 0) !== context.epoch ||
      !wc ||
      wc.isDestroyed()
    )
      throw Error("La pestaña cambió o no está visible; solicitud rechazada.");
    const b = view.getBounds();
    if (JSON.stringify(b) !== JSON.stringify(context.bounds))
      throw Error("Cambió la disposición de la vista.");
    wc.focus();
    if (action.kind === "click") {
      let x = Math.round(action.x * context.width),
        y = Math.round(action.y * context.height);
      if (context.scope === "browser") {
        x -= b.x;
        y -= b.y;
      }
      if (x < 0 || y < 0 || x >= b.width || y >= b.height)
        throw Error("No se permite controlar la interfaz del navegador.");
      wc.sendInputEvent({ type: "mouseDown", x, y, button: "left", clickCount: 1 });
      wc.sendInputEvent({ type: "mouseUp", x, y, button: "left", clickCount: 1 });
    }
    if (action.kind === "wheel")
      wc.sendInputEvent({
        type: "mouseWheel",
        x: Math.floor(b.width / 2),
        y: Math.floor(b.height / 2),
        deltaX: action.dx,
        deltaY: action.dy,
      });
    if (action.kind === "text") await wc.insertText(action.text);
    if (action.kind === "key") {
      wc.sendInputEvent({ type: "keyDown", keyCode: action.key });
      wc.sendInputEvent({ type: "keyUp", keyCode: action.key });
    }
  },
});
function featureAllowed(name) {
  if (
    tor.enabled ||
    tabs.find((t) => t.id === activeId)?.private ||
    (policy && !policy.features[name])
  )
    throw Error("Esta función requiere una pestaña normal y permiso del perfil.");
  if (!profileReadable) throw Error(storageError);
}
async function reloadExtensionTabs() {
  for (const t of tabs.filter((t) => !t.private)) {
    await destroyView(t.id);
    if (t.url !== "bruma://inicio" && !t.suspended) navigate(t, t.url);
  }
}
const actions = createActions({
  execute: async (action) => {
    if (action.type === "read-page") {
      const t = tabs.find((t) => t.id === action.tabId);
      if (!t || t.private || t.url !== action.url || (t.documentEpoch || 0) !== action.epoch)
        throw Error("El documento cambió; la lectura fue revocada.");
      const read = await browserTools.run({ type: "reader", tabId: t.id });
      if (t.private || t.url !== action.url || (t.documentEpoch || 0) !== action.epoch)
        throw Error("El documento cambió durante la lectura.");
      lastAgentRead = {
        title: read.title,
        url: read.url,
        text: read.text.slice(0, 6000),
        at: Date.now(),
      };
    } else if (action.type === "navigate") await command("navigate", action.url);
    else await command("settings", { theme: action.theme });
  },
});
const profileFile = () => path.join(app.getPath("userData"), "preferences.json");
const state = () => {
  const tab = tabs.find((t) => t.id === activeId);
  const origin = siteOrigin(tab?.url);
  return {
    settings,
    startupLayout: process.argv.some((a) => a.startsWith("--siam-layout=")),
    recentlyClosed,
    sharing: share.snapshot(),
    vault: vault.snapshot(),
    extensions: extensions.list(),
    agentsPaused: actions.paused(),
    lastAgentRead,
    findResult,
    tor: { ...torState },
    vpn: vpn.snapshot(),
    identity,
    identities,
    splitIds,
    managed: policy
      ? {
          locked: Object.keys(policy.settings),
          restrictedNavigation: policy.allowedOrigins !== undefined,
          downloads: policy.downloads,
          features: policy.features,
        }
      : null,
    proposals: actions.list(),
    operations: actions.audit(),
    bookmarks,
    favicons: favicons.snapshot(),
    organizer,
    tabs,
    activeId,
    storageError,
    history: cleanHistory(history, settings.historyDays),
    downloads: downloads.list(),
    media: media.snapshot(),
    site: {
      origin,
      configurable: !!secureOrigin(tab?.url),
      permissions: (tab?.private ? privatePermissions.get(tab.id) : permissions)?.[origin] || {},
    },
    permissionOrigins: Object.keys(permissions),
    blocking: {
      ...trackerBlocker.status,
      excepted: tab?.private
        ? privateBlockingExceptions.get(tab.id)?.has(origin) === true
        : blockingExceptions.includes(origin),
      exceptions: blockingExceptions,
    },
  };
};
const emit = () => {
  if (window && !window.isDestroyed()) window.webContents.send("bruma:state", state());
};
function persist() {
  if (tor.enabled || !profileReadable) return Promise.resolve();
  history = cleanHistory(history, settings.historyDays);
  const data = JSON.stringify(
    {
      version: 2,
      settings,
      bookmarks,
      organizer,
      history,
      permissions,
      blockingExceptions,
      savedTabs: normalTabs(tabs, settings.restoreTabs),
    },
    null,
    2,
  );
  writes = writes
    .catch(() => {})
    .then(async () => {
      await fs.mkdir(app.getPath("userData"), { recursive: true });
      await fs.writeFile(`${profileFile()}.tmp`, data, { mode: 0o600 });
      await fs.rename(`${profileFile()}.tmp`, profileFile());
    });
  return writes;
}
function saveSoon() {
  if (quitting || !profileReadable) return;
  persist()
    .then(() => {
      storageError = "";
    })
    .catch(() => {
      storageError =
        "No se pudieron guardar tus datos. Comprueba el espacio y los permisos del perfil.";
      emit();
    });
}

let pocket = null;
function endPocket() {
  if (!pocket) return;
  const saved = pocket;
  window.setAlwaysOnTop(false);
  window.setMinimumSize(860, 640);
  window.setBounds(saved.bounds);
  if (saved.max) window.maximize();
  pocket = null;
  window.webContents.send("bruma:floating", false);
  layout();
}
function openPocket() {
  if (pocket || policy || tor.enabled || tabs.some((t) => t.private) || !settings.keepIsland)
    return;
  const area = require("electron").screen.getDisplayMatching(window.getBounds()).workArea;
  pocket = { bounds: window.getNormalBounds(), max: window.isMaximized() };
  layout();
  if (window.isMinimized()) window.restore();
  if (pocket.max) window.unmaximize();
  window.setMinimumSize(310, 270);
  const width = Math.min(416, area.width),
    height = Math.min(500, area.height);
  window.setBounds({
    width,
    height,
    x: area.x + Math.round((area.width - width) / 2),
    y: area.y + (settings.activityPlacement === "bottom" ? area.height - height : 0),
  });
  window.setAlwaysOnTop(true);
  window.webContents.send("bruma:floating", true);
  window.show();
  window.focus();
  return true;
}
function layout() {
  const pair = splitIds?.every((id) => tabs.some((t) => t.id === id)) ? splitIds : null;
  const contentBounds = browserTools.layout(bounds, activeId, overlay || !!pocket);
  const rectangles = pair ? splitBounds(contentBounds, pair.length) : [contentBounds];
  for (const [id, view] of views) {
    const index = pair ? pair.indexOf(id) : id === activeId ? 0 : -1;
    const tab = tabs.find((t) => t.id === id);
    const visible =
      index >= 0 && !pocket && !overlay && tab?.url !== "bruma://inicio" && !tab?.error;
    view.setVisible(visible);
    if (visible) view.setBounds(rectangles[index]);
  }
}
function newTab(privateMode = false) {
  if (privateMode || tor.enabled) {
    vault.lock();
    share.stop();
  }
  splitIds = null;
  const tab = {
    id: crypto.randomUUID(),
    title: privateMode ? "Pestaña privada" : "Nueva pestaña",
    url: "bruma://inicio",
    private: tor.enabled || privateMode,
    loading: false,
    blocked: 0,
    error: "",
    canBack: false,
    canForward: false,
  };
  tabs.push(tab);
  activeId = tab.id;
  layout();
  emit();
  return tab;
}
function configureSession(ses) {
  if (sessions.has(ses)) return;
  sessions.add(ses);
  const allowed = (wc, permission, requestingURL, details) => {
    const tab = tabs.find((t) => views.get(t.id)?.webContents === wc);
    if (!tab || !wc || wc.isDestroyed()) return false;
    const grants = tab.private ? privatePermissions.get(tab.id) || {} : permissions;
    return permissionAllowed(grants, wc.getURL(), requestingURL, permission, details);
  };
  ses.setPermissionRequestHandler((wc, permission, callback, details) =>
    callback(allowed(wc, permission, details.requestingUrl, details)),
  );
  ses.setPermissionCheckHandler((wc, permission, origin, details) =>
    allowed(wc, permission, origin, details),
  );
  ses.on("will-download", (event, item, wc) => {
    if (policy?.downloads === false) {
      event.preventDefault();
      return;
    }
    downloads.handle(
      event,
      item,
      tabs.find((t) => views.get(t.id)?.webContents === wc),
    );
  });
  ses.webRequest.onBeforeSendHeaders(
    { urls: ["http://*/*", "https://*/*"] },
    (details, callback) => {
      callback({
        requestHeaders: privateHeaders(
          details.requestHeaders,
          settings.privacySignal && !tor.enabled,
        ),
      });
    },
  );
  ses.webRequest.onBeforeRequest((details, callback) => {
    const tab = tabs.find((t) => views.get(t.id)?.webContents.id === details.webContentsId);
    // The initiator remains stable across redirects; exceptions belong to the top-level tab.
    const origin = siteOrigin(tab?.url);
    const excepted = tab?.private
      ? privateBlockingExceptions.get(tab.id)?.has(origin)
      : blockingExceptions.includes(origin);
    const sourceUrl = siteOrigin(details.initiatorOrigin)
      ? details.initiatorOrigin
      : details.referrer || tab?.url;
    const blocked =
      (tor.enabled && torState.status !== "ready") ||
      !permitsURL(policy, details.url) ||
      (settings.blockPings && !excepted && details.resourceType === "ping") ||
      (settings.blockTrackers &&
        !excepted &&
        settings.blockedDomains.some((domain) => {
          try {
            const host = new URL(details.url).hostname;
            return host === domain || host.endsWith(`.${domain}`);
          } catch {
            return false;
          }
        })) ||
      shouldBlock({
        blocker: trackerBlocker,
        url: details.url,
        sourceUrl,
        topUrl: tab?.url,
        type: details.resourceType,
        enabled: settings.blockTrackers,
        excepted,
        minimal: settings.mode === "minimal",
      });
    if (blocked) {
      if (tab) {
        tab.blocked++;
        emit();
      }
    }
    callback({ cancel: blocked });
  });
}
function applyPageStyles(tab, wc) {
  if (!wc || wc.isDestroyed()) return Promise.resolve();
  const run = async () => {
    if (!wc || wc.isDestroyed()) return;
    const url = wc.getURL();
    if (!/^https?:/.test(url)) return;
    if (wc.siamCSS) {
      try {
        await wc.removeInsertedCSS(wc.siamCSS);
      } catch {}
      wc.siamCSS = null;
    }
    const own = cleanSiteCSS(
      settings.siteStyles.find((s) => s.origin === siteOrigin(url))?.css || "",
    );
    const dark = settings.forceDarkPages
      ? "html {filter: invert(1) hue-rotate(180deg) !important; background: #ffffff !important;} img,video,canvas,svg {filter: invert(1) hue-rotate(180deg) !important;}"
      : "";
    if ((own || dark) && !wc.isDestroyed() && wc.getURL() === url) {
      try {
        wc.siamCSS = await wc.insertCSS(dark + "\n" + own, { cssOrigin: "author" });
      } catch {}
    }
  };
  wc.siamStyleTask = (wc.siamStyleTask || Promise.resolve()).catch(() => {}).then(run);
  return wc.siamStyleTask;
}

function makeView(tab) {
  const partition = tab.private ? `private-${tab.id}` : "persist:bruma-web";
  const ses = session.fromPartition(partition, { cache: !tab.private });
  configureSession(ses);
  const proxyReady = tor.enabled ? ses.setProxy(proxyConfig(tor.port)) : Promise.resolve();
  const view = new WebContentsView({
    webPreferences: {
      session: ses,
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      javascript: settings.mode !== "minimal",
      webSecurity: true,
      navigateOnDragDrop: false,
      safeDialogs: true,
      spellcheck: false,
    },
  });
  view.proxyReady = proxyReady;
  views.set(tab.id, view);
  window.contentView.addChildView(view);
  const wc = view.webContents;
  browserTools.attach(tab, wc);
  wc.setAudioMuted(tab.muted === true);
  wc.setWebRTCIPHandlingPolicy(
    tor.enabled || settings.protectWebRTC ? "disable_non_proxied_udp" : "default",
  );
  wc.setBackgroundThrottling(true);
  view.favicons = favicons.attach(tab, wc);
  wc.on("media-started-playing", () => {
    tab.audible = true;
    emit();
  });
  wc.on("media-paused", () => {
    tab.audible = false;
    emit();
  });
  wc.on("focus", () => {
    if (splitIds?.includes(tab.id) && activeId !== tab.id) {
      activeId = tab.id;
      emit();
    }
  });
  wc.on("before-input-event", (_event, input) => {
    if (
      input.type === "keyDown" &&
      !input.isAutoRepeat &&
      input.key?.length === 1 &&
      !input.control &&
      !input.meta &&
      !input.alt
    )
      window?.webContents.send("bruma:sound", "key");
  });
  wc.on("before-input-event", (event, input) => {
    if (event.defaultPrevented) return;
    if (input.type !== "keyDown") return;
    if (input.key === "F6" || (input.alt && input.key.toLowerCase() === "d")) {
      event.preventDefault();
      window.webContents.focus();
      window.webContents.send("bruma:shortcut", "address");
      return;
    }
    if (!(input.control || input.meta) || input.alt) return;
    const key = input.key.toLowerCase();
    if (key === "tab") {
      event.preventDefault();
      command("cycle-tab", input.shift ? -1 : 1).catch(() => {});
      return;
    }
    if (input.shift && key === "t") {
      event.preventDefault();
      command("reopen-tab").catch(() => {});
      return;
    }
    if (input.shift && key === "n") {
      event.preventDefault();
      newTab(true);
      return;
    }
    const action = Object.keys(settings.shortcuts).find((a) => settings.shortcuts[a] === key);
    if (!action && !input.shift && /^[1-9]$/.test(key)) {
      event.preventDefault();
      const target = tabs.at(key === "9" ? -1 : Number(key) - 1);
      if (target) command("activate", target.id).catch(() => {});
      return;
    }
    if (!action && !input.shift && ["pageup", "pagedown"].includes(key)) {
      event.preventDefault();
      command("cycle-tab", key === "pageup" ? -1 : 1).catch(() => {});
      return;
    }
    if (!action && !input.shift && ["h", "j"].includes(key)) {
      event.preventDefault();
      window.webContents.focus();
      window.webContents.send("bruma:shortcut", key === "h" ? "history" : "downloads");
      return;
    }
    if (!action) return;
    event.preventDefault();
    if (action === "newTab") {
      newTab(input.shift);
      window.webContents.focus();
    }
    if (action === "closeTab") command("close-tab", tab.id).catch(() => {});
    if (action === "reload") wc.reload();
    if (action === "address" || action === "assistant") {
      window.webContents.focus();
      window.webContents.send("bruma:shortcut", action);
    }
  });
  const update = () => {
    if (wc.isDestroyed() || tab.url === "bruma://inicio") return;
    const currentURL = wc.getURL() || tab.url;
    if (siteOrigin(currentURL) !== siteOrigin(tab.url)) {
      tab.favicon = "";
      tab.pageColor = "";
    }
    tab.url = currentURL;
    tab.title = wc.getTitle() || "Cargando…";
    tab.canBack = wc.navigationHistory.canGoBack();
    tab.canForward = wc.navigationHistory.canGoForward();
    emit();
  };
  wc.on("did-start-loading", () => {
    tab.documentEpoch = (tab.documentEpoch || 0) + 1;
    tab.loading = true;
    tab.error = "";
    emit();
  });
  wc.on("did-stop-loading", () => {
    tab.loading = false;
    update();
    layout();
    saveSoon();
  });
  wc.on("dom-ready", async () => {
    await applyPageStyles(tab, wc);
    if (!wc.isDestroyed())
      try {
        const url = wc.getURL();
        const color = await wc.executeJavaScriptInIsolatedWorld(1002, [
          {
            code: `String(document.querySelector('meta[name="theme-color"]')?.content || "").slice(0,20)`,
          },
        ]);
        if (!wc.isDestroyed() && wc.getURL() === url) {
          tab.pageColor = hexColor(color);
          emit();
        }
      } catch {}

    const url = wc.getURL(),
      origin = siteOrigin(url);
    const excepted = tab.private
      ? privateBlockingExceptions.get(tab.id)?.has(origin)
      : blockingExceptions.includes(origin);
    if (!settings.blockTrackers || excepted || !trackerBlocker.cosmeticCSS) return;
    try {
      const tokens = await wc.executeJavaScriptInIsolatedWorld(1001, [
        {
          code: `(() => {
        const classes = new Set(), ids = new Set();
        const nodes = document.querySelectorAll('[class],[id]');
        for (let i = 0; i < Math.min(nodes.length,4000); i++) {
          const el = nodes[i];
          let visited = 0;
          for (const c of el.classList) {
            if (++visited > 256) break;
            if (c.length < 512 && classes.size < 4000) classes.add(c);
          }
          if (el.id && el.id.length < 512 && ids.size < 4000) ids.add(el.id);
        }
        return { classes: Array.from(classes), ids: Array.from(ids) };
      })()`,
        },
      ]);
      if (wc.isDestroyed() || wc.getURL() !== url || !settings.blockTrackers) return;
      const css = trackerBlocker.cosmeticCSS(url, tokens);
      if (css) await wc.insertCSS(css, { cssOrigin: "user" });
    } catch {
      /* Navigation may destroy the old document. Never run list scriptlets. */
    }
  });
  wc.on("did-finish-load", () => {
    update();
    history = rememberVisit(history, tab, settings.historyDays);
    saveSoon();
    emit();
  });
  wc.on("page-title-updated", update);
  wc.on("did-navigate", update);
  wc.on("did-navigate-in-page", (_event, _url, isMainFrame) => {
    if (!isMainFrame) return;
    update();
    history = rememberVisit(history, tab, settings.historyDays);
    saveSoon();
  });
  wc.on("did-fail-load", (_event, code, description, _url, mainFrame) => {
    if (mainFrame && code !== -3) {
      tab.error = `No se pudo cargar la página (${description}).`;
      if (tor.enabled && /PROXY|SOCKS/.test(description)) {
        torState.status = "blocked";
        torState.verifiedAt = null;
        torState.message = "El proxy Tor falló. Comprueba o reconecta Tor desde Red.";
      }
      tab.loading = false;
      layout();
      if (tab.id === activeId) window.webContents.focus();
      emit();
    }
  });
  wc.on("will-navigate", (event, url) => {
    try {
      navigationTarget(url);
      if (!permitsURL(policy, url)) throw Error("Destino bloqueado por política.");
    } catch {
      event.preventDefault();
    }
  });
  wc.on("will-redirect", (event, url) => {
    try {
      navigationTarget(url);
      if (!permitsURL(policy, url)) throw Error("Destino bloqueado por política.");
    } catch {
      event.preventDefault();
    }
  });
  wc.on("will-attach-webview", (event) => event.preventDefault());
  wc.setWindowOpenHandler(({ url }) => {
    try {
      const target = navigationTarget(url);
      const next = newTab(tab.private);
      next.parentId = tab.id;
      navigate(next, target);
    } catch {}
    return { action: "deny" };
  });
  return view;
}
function navigate(tab, input) {
  const requested = navigationTarget(input, settings.searchEngine, settings.customSearchEngines);
  const url = settings.cleanLinks ? cleanLink(requested) : requested;
  if (url !== "bruma://inicio" && !permitsURL(policy, url))
    throw Error("Destino bloqueado por política administrada.");
  if (tor.enabled && url !== "bruma://inicio" && torState.status !== "ready")
    throw Error(
      "Tor no está listo. Conecta Tor desde el panel Red; la navegación permanece bloqueada.",
    );
  if (siteOrigin(url) !== siteOrigin(tab.url)) {
    tab.favicon = "";
    tab.pageColor = "";
  }
  tab.suspended = false;
  tab.error = "";
  tab.loading = url !== "bruma://inicio";
  tab.url = url;
  if (url === "bruma://inicio") {
    destroyView(tab.id).catch(() => {});
    tab.title = tab.private ? "Pestaña privada" : "Nueva pestaña";
  } else {
    const view = views.get(tab.id) || makeView(tab);
    view.favicons.reset();
    view.proxyReady
      .then(() => {
        if (!view.webContents.isDestroyed() && tab.url === url)
          return view.webContents.loadURL(url);
      })
      .catch(() => {});
  }
  layout();
  emit();
}
async function destroyView(id, clearPrivate = false) {
  browserTools.cleanup(id);
  if (clearPrivate) {
    privatePermissions.delete(id);
    privateBlockingExceptions.delete(id);
    downloads.clearPrivate(id);
  }
  const view = views.get(id);
  view?.favicons?.stop();
  const ses =
    view?.webContents.session || (clearPrivate ? session.fromPartition(`private-${id}`) : null);
  if (view) {
    window.contentView.removeChildView(view);
    view.webContents.close();
    views.delete(id);
  }
  if (clearPrivate && ses) {
    await ses.clearStorageData();
    await ses.clearCache();
    sessions.delete(ses);
  }
}
async function connectTor() {
  if (!tor.enabled || torBusy)
    throw Error("La conexión Tor no está disponible o ya está en curso.");
  torBusy = true;
  torState.status = "connecting";
  torState.message = "";
  torState.verifiedAt = null;
  torState.progress = 0;
  emit();
  try {
    for (const ses of sessions) await ses.closeAllConnections();
    if (tor.source === "managed") {
      await torProcess?.stop();
      torProcess = await startTor({
        signal: torShutdown.signal,
        binary: process.env.BRUMA_TOR_BINARY || "tor",
        directory: path.join(torDirectory, "tor"),
        port: tor.port,
        onProgress: (progress) => {
          torState.progress = progress;
          emit();
        },
        onExit: () => {
          torState.status = "blocked";
          torState.verifiedAt = null;
          torState.message = "Tor se cerró. La navegación está bloqueada.";
          for (const ses of sessions) ses.closeAllConnections().catch(() => {});
          for (const view of views.values()) view.webContents.stop();
          emit();
        },
      });
      await torProcess.ready;
    }
    const probe = session.fromPartition("tor-verification");
    probe.setPermissionRequestHandler((_wc, _permission, callback) => callback(false));
    await probe.setProxy(proxyConfig(tor.port));
    await probe.closeAllConnections();
    const response = await probe.fetch("https://check.torproject.org/api/ip", {
      signal: AbortSignal.any([torShutdown.signal, AbortSignal.timeout(30000)]),
      cache: "no-store",
      redirect: "error",
      credentials: "omit",
    });
    if (!response.ok) throw Error("No se pudo verificar la salida Tor.");
    const body = await response.text();
    if (body.length > 4096 || JSON.parse(body).IsTor !== true)
      throw Error("La comprobación no confirmó una salida Tor. La navegación sigue bloqueada.");
    if (
      tor.source === "managed" &&
      (torProcess.child.exitCode !== null || torProcess.child.signalCode !== null)
    )
      throw Error("Tor se cerró durante la verificación.");
    torShutdown.signal.throwIfAborted();
    torState.status = "ready";
    torState.verifiedAt = new Date().toISOString();
    torState.message =
      "Salida Tor verificada. Si el proxy falla, las peticiones fallan sin conexión directa.";
  } catch (error) {
    torState.status = "blocked";
    torState.message = error.message;
    await torProcess?.stop();
  } finally {
    torBusy = false;
    emit();
  }
}
const browserImporter = require("../core/browser-import.cjs").createBrowserImporter();
let mollyEngine;
const getMolly = () =>
  (mollyEngine ||= require("../core/molly.cjs").createMolly({
    database: path.join(app.getPath("userData"), "molly.sqlite"),
  }));
async function snapshotPages(ids) {
  if (tor.enabled || tabs.find((t) => t.id === activeId)?.private)
    throw Error("Lee páginas desde una ventana normal");
  const result = [];
  for (const id of [...new Set(Array.isArray(ids) ? ids : [activeId])].slice(0, 4)) {
    const t = tabs.find((t) => t.id === id),
      wc = views.get(id)?.webContents;
    if (!t || t.private || !/^https?:/.test(t.url) || !wc || wc.isDestroyed()) continue;
    const url = wc.getURL();
    const html = await wc.executeJavaScriptInIsolatedWorld(1008, [
      {
        code: `(()=>{const originals=[document.documentElement,...document.documentElement.querySelectorAll('*')];if(originals.length>20000)throw Error('La página supera el límite de lectura segura');const d=document.documentElement.cloneNode(true),copies=[d,...d.querySelectorAll('*')];for(let i=1;i<originals.length;i++){if(!d.contains(copies[i]))continue;const source=originals[i];if(source.matches('script,style,noscript,template,form,input,textarea,select,iframe,object,embed,[contenteditable],[hidden],[aria-hidden="true"]')){copies[i].remove();continue;}const css=getComputedStyle(source);if(css.display==='none'||css.visibility==='hidden'||css.opacity==='0')copies[i].remove();}return d.outerHTML.slice(0,1500000);})()`,
      },
    ]);
    if (wc.isDestroyed() || wc.getURL() !== url) throw Error("La página cambió durante la lectura");
    result.push({ title: t.title, url, ...require("../core/extraction.cjs").cleanSnapshot(html) });
  }
  return result;
}
function launcherArt(value) {
  const image = value ? nativeImage.createFromDataURL(value) : null;
  return image && !image.isEmpty()
    ? image
    : nativeImage.createFromPath(path.join(__dirname, "../dist/brand/siam.png"));
}
async function command(action, data) {
  assertSoftwareAction(settings, action);
  if (policy && ["vpn", "vpn-download"].includes(action))
    throw Error("La VPN del equipo se gestiona fuera del perfil administrado.");
  if (
    tor.enabled &&
    [
      "open-identity",
      "create-identity",
      "refresh-identities",
      "open-tor",
      "network",
      "assistant",
      "vpn",
      "vpn-download",
    ].includes(action)
  )
    throw Error(
      "Esta operación está desactivada en la ventana Tor para evitar conexiones fuera de Tor.",
    );
  if (
    !profileReadable &&
    [
      "settings",
      "organizer",
      "save-session",
      "delete-session",
      "import-personal-data",
      "bookmark",
      "remove-bookmark",
      "move-bookmark",
      "reorder-bookmark",
      "edit-bookmark",
      "clear-history",
      "clear-data",
      "permission",
      "reset-permissions",
      "tracker-exception",
      "reset-tracker-exceptions",
      "create-identity",
    ].includes(action)
  )
    throw new Error(storageError);
  const tab = tabs.find((t) => t.id === activeId);
  if (action.startsWith("molly-")) {
    if (policy && !policy.features.agents)
      throw Error("El asistente está desactivado por el perfil administrado");
    const privateMode = !!tor.enabled || !!tab.private;
    const engine = getMolly();
    if (action === "molly-state") {
      const result = engine.snapshot();
      return privateMode
        ? {
            ...result,
            providers: result.providers.filter((p) => p.localOnly),
            documents: [],
            chats: [],
          }
        : result;
    }
    if (action === "molly-cancel") {
      engine.cancel();
      return true;
    }
    if (action === "molly-chat") {
      if (!settings.assistantEnabled) throw Error("Activa Molly antes de conversar");
      return engine.chat(data, { privateMode });
    }
    if (action === "molly-snapshot") return snapshotPages(data?.ids);
    if (privateMode) throw Error("Configura motores y biblioteca desde una ventana normal");
    const methods = {
      "molly-provider-save": () => engine.saveProvider(data),
      "molly-provider-remove": () => engine.removeProvider(data.id),
      "molly-models": () => engine.models(data.id),
      "molly-history": () => engine.history(data.id),
      "molly-chat-delete": () => engine.deleteChat(data.id),
      "molly-document-add": () => engine.addDocument(data),
      "molly-document-delete": () => engine.deleteDocument(data.id),
      "molly-document-get": () => engine.document(data.id),
      "molly-search": () => engine.search(data.text),
      "molly-extract": () => require("../core/extraction.cjs").extract(data),
    };
    if (methods[action]) return methods[action]();
    if (action === "molly-export") {
      if (
        policy?.downloads === false ||
        !["json", "csv", "md"].includes(data?.format) ||
        typeof data.text !== "string" ||
        Buffer.byteLength(data.text) > 2000000
      )
        throw Error("Exportación no permitida");
      const r = await dialog.showSaveDialog(window, {
        title: "Guardar resultado",
        defaultPath: `siam-extraccion.${data.format}`,
        properties: ["showOverwriteConfirmation"],
      });
      if (r.canceled) return false;
      await fs.writeFile(r.filePath, data.text, { mode: 0o600 });
      return true;
    }
    throw Error("Acción del asistente desconocida");
  }
  if (action.startsWith("import-browser-")) {
    if (policy || tor.enabled || tab.private || !profileReadable)
      throw Error("Importa en un perfil normal no administrado");
    if (action === "import-browser-discover") return browserImporter.discover();
    if (action === "import-browser-folder") {
      if (!["chromium", "firefox"].includes(data?.kind)) throw Error("Tipo de navegador no válido");
      const r = await dialog.showOpenDialog(window, {
        title: "Carpeta de perfiles del navegador",
        properties: ["openDirectory"],
      });
      if (r.canceled) return [];
      return browserImporter.discover({ directory: r.filePaths[0], kind: data.kind });
    }
    if (action === "import-browser-preview") return browserImporter.preview(data);
    if (action === "import-browser-cancel") {
      browserImporter.cancel(data?.ticket);
      return true;
    }
    if (action === "import-browser-apply") {
      const selected = browserImporter.selection(data?.ticket, data?.ids);
      const passwords = selected.filter((r) => r.kind === "password").map((r) => r.record);
      if (passwords.length) {
        featureAllowed("passwords");
        if (share.snapshot().active) throw Error("Detén compartir antes de importar contraseñas");
      }
      if (selected.some((r) => r.kind === "history") && !data.enableHistory)
        throw Error("Confirma la importación del historial");
      const old = { bookmarks, history, settings };
      const nextBookmarks = [...bookmarks];
      for (const r of selected.filter((r) => r.kind === "bookmark")) {
        if (!nextBookmarks.some((b) => b.url === r.url && b.folder === r.folder))
          nextBookmarks.push({
            id: crypto.randomUUID(),
            title: r.title,
            url: r.url,
            folder: r.folder,
          });
      }
      if (nextBookmarks.length > 5000)
        throw Error("Máximo 5000 marcadores; selecciona menos elementos");
      if (passwords.length) {
        const staged = vault.stageRecords(passwords);
        await vault.apply(staged.ticket);
      }
      bookmarks = nextBookmarks;
      if (selected.some((r) => r.kind === "history")) {
        settings = { ...settings, historyDays: settings.historyDays || 90 };
        history = cleanHistory(
          [...history, ...selected.filter((r) => r.kind === "history")],
          settings.historyDays,
        );
      }
      try {
        await persist();
      } catch (e) {
        ({ bookmarks, history, settings } = old);
        throw Error(
          passwords.length
            ? "Las contraseñas se cifraron, pero no se pudieron guardar los otros datos; puedes reintentar sin duplicarlas"
            : "No se pudo guardar la importación",
        );
      }
      browserImporter.consume(data.ticket);
      emit();
      return {
        bookmarks: selected.filter((r) => r.kind === "bookmark").length,
        history: selected.filter((r) => r.kind === "history").length,
        passwords: passwords.length,
      };
    }
    throw Error("Acción de importación desconocida");
  }
  if (action === "privacy-diagnostics") {
    const wc = views.get(activeId)?.webContents;
    const proxy =
      wc && !wc.isDestroyed()
        ? await wc.session.resolveProxy("https://example.org")
        : "Abre una página para consultar su sesión";
    return {
      Ventana: tor.enabled ? "Tor aislado" : tab.private ? "Privada temporal" : "Normal",
      "Proxy de la página": proxy,
      DNS: tor.enabled ? "Por el proxy Tor (resolución remota)" : settings.secureDNS,
      WebRTC:
        wc && !wc.isDestroyed() ? wc.getWebRTCIPHandlingPolicy() : "Se aplica al abrir una página",
      "Tor verificado": tor.enabled
        ? torState.verifiedAt || "Sin verificar; navegación bloqueada"
        : "No activo",
      "QUIC en Tor": tor.enabled ? app.commandLine.hasSwitch("disable-quic") : "No aplica",
      "Estado Tor": tor.enabled ? torState.status : "No activo",
    };
  }
  switch (action) {
    case "research-cancel":
      research.cancel(data);
      return { cancelled: true };
    case "research-export": {
      if (tor.enabled || tab.private || policy?.downloads === false)
        throw Error("Exporta desde una pestaña normal con descargas permitidas.");
      if (
        !["json", "md"].includes(data?.format) ||
        typeof data.text !== "string" ||
        Buffer.byteLength(data.text) > 8000000
      )
        throw Error("Informe no válido.");
      const choice = await dialog.showSaveDialog(window, {
        title: "Guardar investigación",
        defaultPath: path.join(app.getPath("downloads"), `siam-investigacion.${data.format}`),
        properties: ["showOverwriteConfirmation"],
      });
      if (choice.canceled || !choice.filePath) return false;
      await fs.writeFile(choice.filePath, data.text, { mode: 0o600 });
      return true;
    }
    case "research-run":
      if (tor.enabled || tab.private || policy)
        throw Error("La investigación de red requiere una pestaña normal sin perfil administrado.");
      return research.run(data);
    case "media-status":
      await media.refreshTools();
      return media.snapshot();
    case "media-pick":
      return media.pick();
    case "media-preview":
      return media.preview(data?.id, data?.page ?? 1);
    case "media-install":
      await media.install();
      return media.snapshot();
    case "media-probe":
      return media.probe(data?.url);
    case "media-download":
      return media.download(data?.id, data?.choice);
    case "media-convert":
      return media.convert(data?.id, data?.options);
    case "media-combine":
      return media.combine(data?.ids, data?.format);
    case "media-extract":
      return media.extract(data?.id, data?.name);
    case "media-save":
      return media.saveOriginal(data?.id);
    case "media-capture":
      media.setCapture(data === true);
      return media.snapshot();
    case "media-cancel":
      media.cancel(data);
      return media.snapshot();
    case "media-clear-jobs":
      media.clearJobs();
      return media.snapshot();
    case "media-clear":
      await media.clear();
      return media.snapshot();
    case "sharing-start":
      featureAllowed("sharing");
      if (!/^https?:/.test(tab.url) || !views.has(activeId))
        throw Error("Abre una página web antes de compartir.");
      if (data?.scope === "browser" && tabs.some((other) => other.private))
        throw Error("Cierra las pestañas privadas antes de compartir el navegador entero.");
      vault.lock();
      await share.start({ ...data, tabId: activeId });
      break;
    case "sharing-stop":
      share.stop();
      break;
    case "sharing-decide":
      if (typeof data?.approve !== "boolean") throw Error("Decisión no válida.");
      featureAllowed("sharing");
      await share.decide(data.id, data.approve);
      break;
    case "vault-lock":
      vault.lock();
      break;
    case "vault-create":
    case "vault-unlock":
    case "vault-preview":
    case "vault-apply":
    case "vault-reveal":
    case "vault-copy":
    case "vault-remove":
    case "vault-fill":
    case "vault-export": {
      featureAllowed("passwords");
      if (share.snapshot().active) throw Error("Detén compartir antes de usar contraseñas.");
      if (action === "vault-create") await vault.create(data?.mode, data?.pass);
      if (action === "vault-unlock") await vault.unlock(data?.pass);
      if (action === "vault-preview") return vault.preview(data?.csv, data?.profile);
      if (action === "vault-apply") await vault.apply(data?.ticket);
      if (action === "vault-remove") await vault.remove(data?.id);
      if (action === "vault-reveal") return vault.get(data?.id).password;
      if (action === "vault-copy") {
        clearSecretClipboard();
        clipboardSecret = vault.get(data?.id).password;
        clipboard.writeText(clipboardSecret);
        clipboardTimer = setTimeout(clearSecretClipboard, 30000);
        clipboardTimer.unref();
      }
      if (action === "vault-export") {
        if (policy?.downloads === false) throw Error("Exportación bloqueada.");
        const r = await dialog.showSaveDialog(window, {
          title: "Exportar bóveda cifrada",
          defaultPath: "siam-vault.json",
          properties: ["showOverwriteConfirmation"],
        });
        if (!r.canceled && r.filePath) {
          if (share.snapshot().active || vault.snapshot().locked)
            throw Error("Vuelve a desbloquear la bóveda.");
          const encrypted =
            data?.profile !== undefined
              ? await vault.exportProfile(data.profile)
              : vault.exportEncrypted();
          await fs.writeFile(r.filePath, encrypted, { mode: 0o600 });
          return true;
        }
        return false;
      }
      if (action === "vault-fill") {
        const entry = vault.get(data?.id),
          wc = views.get(activeId)?.webContents;
        if (
          !wc ||
          wc.isDestroyed() ||
          !tab.url.startsWith("https:") ||
          siteOrigin(tab.url) !== entry.origin
        )
          throw Error("Rellena solo en el origen HTTPS exacto de esta credencial.");
        const expected = tab.url,
          payload = JSON.stringify({
            username: entry.username,
            password: entry.password,
            origin: entry.origin,
          });
        try {
          await wc.executeJavaScriptInIsolatedWorld(1007, [
            {
              code: `(()=>{const r=${payload};if(location.origin!==r.origin)throw Error("El sitio cambió");const visible=e=>!e.disabled&&!e.readOnly&&e.getBoundingClientRect().width>0&&getComputedStyle(e).visibility!=="hidden";const fields=[...document.querySelectorAll('input[type="password"]')].filter(visible);if(fields.length!==1)throw Error("Se requiere un único campo de contraseña visible");const p=fields[0],form=p.form;if(form&&new URL(form.action||location.href,location.href).origin!==r.origin)throw Error("El formulario envía a otro origen");const u=[...(form||document).querySelectorAll('input[autocomplete="username"],input[type="email"],input[type="text"]')].filter(visible)[0];const set=(e,v)=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(e,v);e.dispatchEvent(new Event("input",{bubbles:true}));e.dispatchEvent(new Event("change",{bubbles:true}));};if(u)set(u,r.username);set(p,r.password);return true;})()`,
            },
          ]);
        } catch {
          throw Error(
            "No se pudo rellenar: se requiere un campo visible y un formulario que no envíe a otro origen.",
          );
        }
        if (wc.isDestroyed() || wc.getURL() !== expected)
          throw Error("El sitio cambió durante el rellenado.");
      }
      break;
    }
    case "extensions-discover":
      featureAllowed("extensions");
      if (tab.private || tor.enabled || policy || settings.freeSoftwareOnly)
        throw Error("Usa un perfil local normal para buscar extensiones.");
      await browserImporter.discover();
      return browserImporter.extensionCandidates();
    case "extensions-review-profile":
      featureAllowed("extensions");
      if (tab.private || tor.enabled || policy || settings.freeSoftwareOnly)
        throw Error("Usa un perfil local normal para revisar extensiones.");
      return extensions.prepare(await browserImporter.extensionDirectory(data?.id));
    case "extensions-store": {
      featureAllowed("extensions");
      if (
        !tab ||
        tab.private ||
        tor.enabled ||
        policy ||
        settings.freeSoftwareOnly ||
        !["reading", "motion", "links", "print"].includes(data?.id)
      )
        throw Error("Catálogo no disponible en este perfil.");
      return extensions.prepare(path.join(__dirname, "../core/store", data.id));
    }
    case "extensions-package": {
      featureAllowed("extensions");
      if (!tab || tab.private || tor.enabled || policy || settings.freeSoftwareOnly)
        throw Error("Abre un perfil local normal.");
      const r = await dialog.showOpenDialog(window, {
        title: "Revisar extensión de contenido",
        properties: ["openFile"],
        filters: [{ name: "Código fuente ZIP o XPI sin firma", extensions: ["zip", "xpi"] }],
      });
      if (r.canceled || !r.filePaths[0]) return null;
      return extensions.prepare(r.filePaths[0]);
    }
    case "extensions-prepare":
      featureAllowed("extensions");
      return extensions.prepare();
    case "extensions-install":
      featureAllowed("extensions");
      await extensions.install(data?.ticket);
      await reloadExtensionTabs();
      break;
    case "extensions-remove":
      featureAllowed("extensions");
      await extensions.remove(data);
      await reloadExtensionTabs();
      break;
    case "extensions-export": {
      featureAllowed("extensions");
      if (policy?.downloads === false) throw Error("Exportación bloqueada.");
      const bytes = await extensions.export(data);
      const r = await dialog.showSaveDialog(window, {
        title: "Exportar extensión local revisada",
        defaultPath: "siam-extension.zip",
        properties: ["showOverwriteConfirmation"],
      });
      if (!r.canceled && r.filePath) await fs.writeFile(r.filePath, bytes, { mode: 0o600 });
      break;
    }
    case "agents-pause":
      if (data !== true) featureAllowed("agents");
      actions.pause(data);
      lastAgentRead = null;
      break;
    case "agent-read-proposal":
      featureAllowed("agents");
      await actions.propose({
        type: "read-page",
        url: tab.url,
        tabId: tab.id,
        epoch: tab.documentEpoch || 0,
      });
      break;
    case "verify-source": {
      featureAllowed("agents");
      const ses = session.fromPartition("persist:bruma-web");
      configureSession(ses);
      return require("../core/source-check.cjs").checkSource(data, {
        fetcher: (...args) => ses.fetch(...args),
        allowed: (u) => permitsURL(policy, u),
      });
    }
    case "save-session": {
      if (tor.enabled || tab.private) throw Error("Guarda sesiones desde una pestaña normal.");
      if (organizer.sessions.length >= 20) throw Error("Máximo 20 sesiones guardadas.");
      const saved = require("../core/tab-sessions.mjs").snapshotTabs(
        data,
        tabs,
        activeId,
        splitIds,
      );
      organizer.sessions.unshift(saved);
      await persist();
      break;
    }
    case "restore-session": {
      if (tor.enabled || tab.private) throw Error("Restaura desde una pestaña normal.");
      const saved = organizer.sessions.find((s) => s.id === data);
      if (!saved) throw Error("Sesión desconocida.");
      const restored = [];
      for (const [index, record] of saved.tabs.entries()) {
        if (!permitsURL(policy, record.url)) continue;
        const next = newTab();
        Object.assign(next, {
          pinned: record.pinned,
          group: record.group,
          parentId: restored[record.parentIndex]?.id,
        });
        restored[index] = next;
        navigate(next, record.url);
      }
      if (restored.some(Boolean)) {
        activeId = (restored[saved.active] || restored.find(Boolean)).id;
        const tiled = saved.tiled.map((i) => restored[i]?.id).filter(Boolean);
        splitIds = tiled.length >= 2 && tiled.includes(activeId) ? tiled : null;
      }
      layout();
      break;
    }
    case "delete-session":
      organizer.sessions = organizer.sessions.filter((s) => s.id !== data);
      await persist();
      break;
    case "reopen-tab": {
      if (tor.enabled || tab.private) throw Error("No se recuperan pestañas privadas.");
      const i = data ? recentlyClosed.findIndex((t) => t.id === data) : 0;
      if (i < 0 || !recentlyClosed[i]) throw Error("No hay pestaña que recuperar.");
      const [saved] = recentlyClosed.splice(i, 1);
      const next = newTab();
      Object.assign(next, { group: saved.group, pinned: saved.pinned });
      navigate(next, saved.url);
      break;
    }
    case "cycle-tab": {
      if (![-1, 1].includes(data)) throw Error("Dirección no válida.");
      const index = tabs.findIndex((t) => t.id === activeId);
      await command("activate", tabs[(index + data + tabs.length) % tabs.length].id);
      break;
    }
    case "periodic-reload": {
      const target = tabs.find((t) => t.id === data?.id);
      if (
        !target ||
        target.private ||
        tor.enabled ||
        ![0, 30, 60, 120, 300, 600, 1800].includes(data.seconds)
      )
        throw Error("Intervalo o pestaña no válido.");
      target.reloadSeconds = data.seconds;
      target.reloadAt = data.seconds ? Date.now() + data.seconds * 1000 : 0;
      break;
    }
    case "state":
      return state();
    case "tool": {
      const result = await browserTools.run(data);
      emit();
      return result;
    }
    case "organizer": {
      if (tor.enabled) throw Error("Las herramientas personales no guardan datos en Tor.");
      const { cleanOrganizer } = require("../core/organizer.mjs");
      organizer = cleanOrganizer({ ...organizer, ...data });
      await persist();
      break;
    }
    case "save-personal-file": {
      if (policy?.downloads === false || tor.enabled || tab.private)
        throw Error("Exporta desde una pestaña normal con descargas permitidas.");
      if (
        !["calendar", "transfer"].includes(data?.kind) ||
        typeof data.text !== "string" ||
        Buffer.byteLength(data.text) > 8100000
      )
        throw Error("Archivo personal no válido.");
      const name = data.kind === "calendar" ? "siam-calendario.ics" : "siam-transferencia.siam";
      const result = await dialog.showSaveDialog(window, {
        title: "Guardar archivo personal",
        defaultPath: name,
        properties: ["showOverwriteConfirmation"],
      });
      if (!result.canceled && result.filePath)
        await fs.writeFile(result.filePath, data.text, { mode: 0o600 });
      return { ok: !result.canceled };
    }
    case "export-personal-data":
      if (policy?.downloads === false) throw Error("La exportación está desactivada por política.");
      if (tor.enabled || tab.private)
        throw Error("Abre una pestaña normal para exportar datos personales.");
      return { format: "siam-personal", version: 1, bookmarks, organizer };
    case "import-personal-data": {
      if (tor.enabled || tab.private)
        throw Error("Abre una pestaña normal para importar datos personales.");
      if (data?.format !== "siam-personal" || data.version !== 1)
        throw Error("Copia personal no válida.");
      const clean = cleanProfile(data);
      bookmarks = clean.bookmarks;
      organizer = clean.organizer;
      await persist();
      break;
    }
    case "refresh-feed": {
      if (tor.enabled || tab.private) throw Error("Actualiza fuentes desde una pestaña normal.");
      const feed = organizer.feeds.find((f) => f.id === data);
      if (!feed) throw Error("Fuente desconocida.");
      const { fetchFeed } = require("../core/feeds.cjs");
      const feedSession = session.fromPartition("persist:bruma-web");
      configureSession(feedSession);
      const result = await fetchFeed(feed.url, {
        fetcher: (...args) => feedSession.fetch(...args),
        allowed: (url) => permitsURL(policy, url),
      });
      if (organizer.feeds.includes(feed)) {
        Object.assign(feed, result, { updatedAt: Date.now() });
        await persist();
      }
      break;
    }
    case "vpn":
      await vpn.command(data?.action, data?.consent);
      break;
    case "vpn-download":
      await shell.openExternal(DOWNLOAD_URL);
      break;
    case "integration-open": {
      const item = require("../core/integrations.json").find(
        (item) => item.id === data && item.kind === "app",
      );
      if (!item || tab.private || policy || tor.enabled)
        throw Error("Servicio no disponible en este contexto.");
      await shell.openExternal(item.url);
      break;
    }
    case "connect-tor":
      await connectTor();
      break;
    case "open-tor": {
      const options = torOptions([
        "--bruma-tor",
        `--bruma-tor-source=${data?.source}`,
        `--bruma-tor-port=${data?.port}`,
      ]);
      const child = spawn(
        process.execPath,
        [
          ...(app.isPackaged ? [] : [app.getAppPath()]),
          "--bruma-tor",
          `--bruma-tor-source=${options.source}`,
          `--bruma-tor-port=${options.port}`,
          ...(process.platform === "linux" && !process.env.DISPLAY
            ? ["--ozone-platform=headless"]
            : []),
        ],
        { env: { ...process.env, BRUMA_DATA_DIR: profileRoot }, stdio: "ignore", detached: true },
      );
      await new Promise((resolve, reject) => {
        child.once("spawn", resolve);
        child.once("error", reject);
      });
      child.unref();
      break;
    }
    case "propose-action":
      featureAllowed("agents");
      await actions.propose(data);
      break;
    case "decide-action":
      featureAllowed("agents");
      if (typeof data?.approve !== "boolean") throw Error("Decisión inválida.");
      await actions.decide(data.id, data.approve);
      break;
    case "page-selection": {
      const wc = views.get(activeId)?.webContents;
      if (!wc || tab.loading || tab.error)
        throw Error("Abre una página antes de seleccionar texto.");
      return wc.executeJavaScript("String(window.getSelection()?.toString() || '').slice(0,12000)");
    }
    case "refresh-identities":
      identities = await listIdentities(profileRoot);
      break;
    case "create-identity":
      await createIdentity(profileRoot, {
        ...data,
        ...(data?.sameAppearance ? { settings, theme: settings.theme } : {}),
      });
      identities = await listIdentities(profileRoot);
      break;
    case "open-identity": {
      if (data !== "default") await readIdentity(profileRoot, data);
      if (!identities.some((i) => i.id === data)) throw Error("Identidad desconocida.");
      if (data === identityId) {
        window.focus();
        break;
      }
      const child = spawn(
        process.execPath,
        [
          ...(app.isPackaged ? [] : [app.getAppPath()]),
          `--bruma-profile=${data}`,
          ...(process.platform === "linux" && !process.env.DISPLAY
            ? ["--ozone-platform=headless"]
            : []),
        ],
        {
          env: { ...process.env, BRUMA_DATA_DIR: profileRoot },
          stdio: "ignore",
          detached: true,
        },
      );
      await new Promise((resolve, reject) => {
        child.once("spawn", resolve);
        child.once("error", reject);
      });
      child.unref();
      break;
    }
    case "tile-tabs": {
      const ids = Array.isArray(data) ? [...new Set(data)].slice(0, 4) : [];
      if (
        ids.length < 2 ||
        !ids.includes(activeId) ||
        ids.some((id) => !tabs.some((t) => t.id === id && t.url !== "bruma://inicio"))
      )
        throw Error("Elige de dos a cuatro pestañas web incluyendo la actual.");
      for (const id of ids) {
        const t = tabs.find((t) => t.id === id);
        if (t.suspended) navigate(t, t.url);
      }
      splitIds = ids;
      layout();
      break;
    }
    case "tab-properties": {
      const t = tabs.find((t) => t.id === data?.id);
      if (!t) throw Error("Pestaña desconocida.");
      if (typeof data.pinned === "boolean") t.pinned = data.pinned;
      if (typeof data.group === "string") t.group = data.group.trim().slice(0, 40);
      break;
    }
    case "tab-appearance": {
      const target = tabs.find((t) => t.id === data?.id);
      if (!target) throw Error("Pestaña desconocida.");
      if (Object.hasOwn(data, "color")) target.customColor = hexColor(data.color);
      if (Object.hasOwn(data, "icon"))
        target.customIcon = require("../core/personalization.mjs").cleanImage(data.icon);
      break;
    }
    case "tab-menu": {
      const t = tabs.find((t) => t.id === data);
      if (!t) throw Error("Pestaña desconocida.");
      const run = (a, d) => () => command(a, d).catch(() => {});
      Menu.buildFromTemplate([
        {
          label: t.pinned ? "Desfijar pestaña" : "Fijar pestaña",
          click: run("tab-properties", { id: t.id, pinned: !t.pinned }),
        },
        {
          label: "Duplicar pestaña",
          click: async () => {
            try {
              newTab(t.private);
              navigate(
                tabs.find((v) => v.id === activeId),
                t.url,
              );
            } catch {}
          },
        },
        {
          label: "Color de pestaña",
          submenu: [
            ["", "Del tema"],
            ["#b49bde", "Lavanda"],
            ["#7eb9a6", "Salvia"],
            ["#dca38e", "Terracota"],
            ["#86aeca", "Océano"],
            ["#d1b86f", "Arena"],
          ].map(([color, label]) => ({
            label,
            type: "radio",
            checked: (t.customColor || "") === color,
            click: run("tab-appearance", { id: t.id, color }),
          })),
        },
        {
          label: "Cambiar icono de esta pestaña…",
          click: async () => {
            try {
              const choice = await dialog.showOpenDialog(window, {
                filters: [{ name: "Icono", extensions: ["png", "webp", "jpg", "jpeg"] }],
                properties: ["openFile"],
              });
              if (choice.canceled) return;
              const file = choice.filePaths[0];
              if ((await fs.stat(file)).size > 250000) throw Error("Icono: máximo 250 KB.");
              const image = nativeImage.createFromBuffer(await fs.readFile(file));
              if (image.isEmpty()) throw Error("Imagen inválida.");
              await command("tab-appearance", {
                id: t.id,
                icon: image.resize({ width: 32, height: 32 }).toDataURL(),
              });
            } catch (e) {
              window?.webContents.send("bruma:notice", e.message);
            }
          },
        },
        { label: "Restablecer icono", click: run("tab-appearance", { id: t.id, icon: "" }) },
        { label: "Silenciar/activar audio", click: run("mute-tab", t.id) },
        { type: "separator" },
        { label: "Cerrar pestaña", click: run("close-tab", { id: t.id, force: true }) },
      ]).popup({ window });
      break;
    }
    case "run-chain": {
      if (tor.enabled) throw Error("Las rutinas están desactivadas en Tor.");
      const chain = organizer.chains.find((c) => c.id === data);
      if (!chain) throw Error("Rutina desconocida.");
      for (const step of chain.steps) {
        if (step === "theme-dark" || step === "theme-light")
          await command("settings", {
            theme: step === "theme-dark" ? "dusk" : "paper",
            themeMode: "manual",
          });
        else if (step.startsWith("compact-"))
          await command("settings", { compact: step === "compact-on" });
        else await command(step, step === "mute-tab" ? activeId : undefined);
      }
      break;
    }
    case "split-tab":
      if (!tabs.some((t) => t.id === data) || data === activeId)
        throw Error("Elige otra pestaña para dividir.");
      splitIds = [activeId, data];
      layout();
      break;
    case "unsplit":
      splitIds = null;
      layout();
      break;
    case "new-tab":
      newTab(data?.private === true);
      break;
    case "mute-tab": {
      const target = tabs.find((t) => t.id === data);
      if (!target) throw Error("Pestaña desconocida.");
      target.muted = !target.muted;
      views.get(target.id)?.webContents.setAudioMuted(target.muted);
      break;
    }
    case "suspend-tab": {
      const target = tabs.find((t) => t.id === data);
      if (!canSuspend(target, { activeId, splitIds }))
        throw Error("Solo se suspenden pestañas normales inactivas, sin audio ni vista dividida.");
      await destroyView(target.id);
      target.suspended = true;
      target.favicon = "";
      target.pageColor = "";
      break;
    }
    case "activate":
      if (tabs.some((t) => t.id === data)) {
        if (splitIds && !splitIds.includes(data)) splitIds[splitIds.indexOf(activeId)] = data;
        activeId = data;
        if (tabs.find((t) => t.id === data)?.private) {
          vault.lock();
          share.stop();
        }
        const target = tabs.find((t) => t.id === data);
        if (target.suspended) navigate(target, target.url);
        layout();
      }
      break;
    case "close-tab": {
      const closing = tabs.find((t) => t.id === (typeof data === "string" ? data : data?.id));
      if (!closing) break;
      if (closing.pinned && data?.force !== true)
        throw Error("Desfija la pestaña o ciérrala desde su menú contextual.");
      if (splitIds?.includes(closing.id)) splitIds = null;
      if (!closing.private && !tor.enabled && /^https?:/.test(closing.url)) {
        recentlyClosed.unshift({
          id: crypto.randomUUID(),
          url: closing.url,
          title: closing.title,
          group: closing.group || "",
          pinned: closing.pinned === true,
        });
        recentlyClosed.splice(20);
      }
      await destroyView(closing.id, closing.private);
      tabs = tabs.filter((t) => t.id !== closing.id);
      if (!tabs.length) newTab();
      else if (activeId === closing.id) {
        const next = tabs.at(-1);
        activeId = next.id;
        if (next.suspended) navigate(next, next.url);
      }
      layout();
      break;
    }
    case "navigate":
      navigate(tab, data);
      break;
    case "back":
      views.get(activeId)?.webContents.navigationHistory.goBack();
      break;
    case "forward":
      views.get(activeId)?.webContents.navigationHistory.goForward();
      break;
    case "reload":
      if (tab.url !== "bruma://inicio") navigate(tab, tab.url);
      break;
    case "home":
      navigate(tab, "bruma://inicio");
      break;
    case "bounds": {
      if (!data || !["x", "y", "width", "height"].every((k) => Number.isFinite(data[k])))
        throw new Error("Dimensiones inválidas.");
      const [w, h] = window.getContentSize();
      const x = Math.max(0, Math.min(w, Math.round(data.x))),
        y = Math.max(0, Math.min(h, Math.round(data.y)));
      bounds = {
        x,
        y,
        width: Math.max(1, Math.min(w - x, Math.round(data.width))),
        height: Math.max(1, Math.min(h - y, Math.round(data.height))),
      };
      layout();
      break;
    }
    case "floating-control":
      if (!pocket || !["restore", "hide"].includes(data)) return false;
      if (data === "hide") window.close();
      else endPocket();
      return true;
    case "overlay":
      overlay = data === true;
      layout();
      break;
    case "windows-launcher": {
      if (
        process.platform !== "win32" ||
        !app.isPackaged ||
        policy ||
        tor.enabled ||
        tabs.some((t) => t.private)
      )
        throw Error("Solo para Windows instalado sin sesiones privadas");
      const { saveLauncher } = require("./launcher.cjs");
      return saveLauncher(
        shell,
        app.getPath("appData"),
        app.getPath("userData"),
        process.execPath,
        identityId,
        launcherArt(settings.customAppIcon),
      );
    }
    case "settings": {
      if (policy && data?.secureDNS && data.secureDNS !== settings.secureDNS)
        throw Error("DNS administrado fuera del perfil");
      const previousDNS = settings.secureDNS;
      const previousMode = settings.mode;
      const previousBlocking = settings.blockTrackers;
      const previousFree = settings.freeSoftwareOnly;
      const nextSettings = managedSettings(policy, settings, data);
      if (previousFree !== nextSettings.freeSoftwareOnly) {
        await extensions.restrict(
          nextSettings.freeSoftwareOnly || tor.enabled || !!(policy && !policy.features.extensions),
        );
        mollyEngine?.cancel();
        // Removing extensions does not undo their scripts in existing documents.
        for (const t of tabs) {
          await destroyView(t.id);
        }
      }
      if (process.platform === "win32" && settings.customAppIcon !== nextSettings.customAppIcon)
        window.setIcon(launcherArt(nextSettings.customAppIcon));
      settings = nextSettings;
      if (tor.enabled)
        settings = { ...settings, historyDays: 0, restoreTabs: false, assistantEnabled: false };
      if (previousMode !== settings.mode || previousBlocking !== settings.blockTrackers) {
        for (const t of tabs) {
          await destroyView(t.id);
          if (t.url !== "bruma://inicio") navigate(t, t.url);
        }
      }
      if (previousFree !== settings.freeSoftwareOnly)
        for (const t of tabs) if (t.url !== "bruma://inicio") navigate(t, t.url);
      for (const t of tabs) {
        const wc = views.get(t.id)?.webContents;
        if (wc && !wc.isDestroyed())
          wc.setWebRTCIPHandlingPolicy(
            tor.enabled || settings.protectWebRTC ? "disable_non_proxied_udp" : "default",
          );
        await applyPageStyles(t, wc);
      }
      if (!tor.enabled && previousDNS !== settings.secureDNS) {
        app.configureHostResolver(
          require("../core/privacy.cjs").resolverOptions(settings.secureDNS),
        );
        for (const ses of sessions) {
          await ses.clearHostResolverCache();
          await ses.closeAllConnections();
        }
      }
      await persist();
      break;
    }
    case "permission": {
      const origin = secureOrigin(tab.url);
      if (
        !origin ||
        !PERMISSIONS.includes(data?.permission) ||
        typeof data?.allow !== "boolean" ||
        data?.origin !== origin
      )
        throw new Error("Permiso u origen inválido. Abre un sitio HTTPS y vuelve a intentarlo.");
      const grants = tab.private
        ? privatePermissions.get(tab.id) || Object.create(null)
        : permissions;
      const current = grants[origin] || {};
      if (data.allow) current[data.permission] = true;
      else delete current[data.permission];
      if (Object.keys(current).length) grants[origin] = current;
      else delete grants[origin];
      if (tab.private) privatePermissions.set(tab.id, grants);
      await persist();
      // Destroy active captures/notifications and recheck every tab sharing this origin.
      for (const t of tabs.filter(
        (t) => siteOrigin(t.url) === origin && (tab.private ? t.id === tab.id : !t.private),
      )) {
        await destroyView(t.id);
        navigate(t, t.url);
      }
      break;
    }
    case "reset-permissions": {
      permissions = Object.create(null);
      privatePermissions.clear();
      await persist();
      for (const t of tabs) {
        await destroyView(t.id);
        if (t.url !== "bruma://inicio") navigate(t, t.url);
      }
      break;
    }
    case "tracker-exception": {
      if (policy?.settings.blockTrackers === true && data?.disabled)
        throw Error("El bloqueo está administrado.");
      const origin = siteOrigin(tab.url);
      if (!origin || data?.origin !== origin || typeof data?.disabled !== "boolean")
        throw new Error("El sitio cambió. Abre de nuevo sus controles de privacidad.");
      if (tab.private) {
        const exceptions = privateBlockingExceptions.get(tab.id) || new Set();
        if (data.disabled) exceptions.add(origin);
        else exceptions.delete(origin);
        privateBlockingExceptions.set(tab.id, exceptions);
      } else {
        blockingExceptions = blockingExceptions.filter((value) => value !== origin);
        if (data.disabled) blockingExceptions.push(origin);
      }
      await persist();
      for (const t of tabs.filter(
        (t) => siteOrigin(t.url) === origin && (tab.private ? t.id === tab.id : !t.private),
      ))
        navigate(t, t.url);
      break;
    }
    case "reset-tracker-exceptions":
      blockingExceptions = [];
      privateBlockingExceptions.clear();
      await persist();
      for (const t of tabs) if (t.url !== "bruma://inicio") navigate(t, t.url);
      break;
    case "cancel-download":
      downloads.cancel(data);
      break;
    case "clear-downloads":
      downloads.clearCompleted();
      break;
    case "clear-history":
      history = [];
      favicons.clear();
      await persist();
      break;
    case "bookmark": {
      const url = navigationTarget(data?.url || tab.url);
      if (url === "bruma://inicio") throw new Error("Abre una página para guardarla.");
      if (!bookmarks.some((b) => b.url === url))
        bookmarks.push({
          id: crypto.randomUUID(),
          url,
          title: String(data?.title || tab.title || url).slice(0, 200),
          folder: folderName(data?.folder),
          ...(!tab.private && tab.url === url && tab.favicon ? { favicon: tab.favicon } : {}),
        });
      await persist();
      break;
    }
    case "island-player": {
      if (
        !tab ||
        tab.private ||
        policy ||
        tor.enabled ||
        !window.isFocused() ||
        typeof data?.id !== "string"
      )
        return null;
      const source = tabs.find((t) => t.id === data.id && !t.private && !t.muted);
      const wc = source && views.get(source.id)?.webContents;
      if (!wc || wc.isDestroyed() || !/^https?:/.test(wc.getURL())) return null;
      const commands = {
        read: "",
        toggle: "if(m.paused) await m.play();else m.pause();",
        back: "m.currentTime=Math.max(0,m.currentTime-10);",
        forward: "m.currentTime=Math.min(m.duration,m.currentTime+10);",
        mute: "m.muted=!m.muted;",
      };
      if (typeof data.op !== "string" || !Object.hasOwn(commands, data.op)) return null;
      // Never evaluate text from a guest or the IPC payload.
      return wc
        .executeJavaScriptInIsolatedWorld(812, [
          {
            code: `(async()=>{
        const read=(${require("../core/tab-track.cjs").toString()});
 if(${JSON.stringify(data.op)}==="read")return read();
 const all=Array.from(document.querySelectorAll("audio,video"));const m=all.find(x=>!x.paused&&!x.ended&&!x.muted&&x.volume>0)||all.find(x=>!x.paused&&!x.ended)||all.find(x=>x.currentTime>0&&!x.ended);if(!m)return null;
 ${commands[data.op]}
 return read();
      })()`,
          },
        ])
        .catch(() => null);
    }
    case "studio-stats": {
      if (!tab || tab.private || policy || tor.enabled || !window.isVisible()) return null;
      const { appStats } = require("../core/widget-extras.mjs");
      return appStats(
        app.getAppMetrics(),
        tabs
          .filter(
            (t) => !t.private && views.get(t.id) && !views.get(t.id).webContents.isDestroyed(),
          )
          .map((t) => [t.id, views.get(t.id).webContents.getOSProcessId()]),
        app.getGPUFeatureStatus(),
      );
    }
    case "studio-models": {
      if (!tab || tab.private || policy || tor.enabled || !settings.assistantEnabled) return null;
      const r = await fetch("http://127.0.0.1:11434/api/ps", {
        redirect: "error",
        signal: AbortSignal.timeout(4500),
      });
      if (!r.ok) throw Error("Ollama no responde");
      return (
        (await r.json()).models
          ?.slice(0, 15)
          .map((m) => ({ name: String(m.name).slice(0, 100), mb: Math.round(m.size / 1048576) })) ||
        []
      );
    }
    case "system-media":
      return settings.systemActivities &&
        !tab.private &&
        !policy &&
        !tor.enabled &&
        window?.isFocused()
        ? readSystemMedia()
        : null;
    case "edit-bookmark": {
      const bookmark = bookmarks.find((b) => b.id === data?.id);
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
      const i = bookmarks.findIndex((b) => b.id === data?.id),
        j = i + (data?.direction === "up" ? -1 : 1);
      if (!["up", "down"].includes(data?.direction) || i < 0)
        throw Error("Marcador o dirección no válido.");
      if (j >= 0 && j < bookmarks.length)
        [bookmarks[i], bookmarks[j]] = [bookmarks[j], bookmarks[i]];
      await persist();
      break;
    }
    case "move-bookmark": {
      const bookmark = bookmarks.find((b) => b.id === data?.id);
      if (!bookmark || typeof data?.folder !== "string") throw new Error("Marcador inválido.");
      bookmark.folder = folderName(data.folder);
      await persist();
      break;
    }
    case "remove-bookmark":
      bookmarks = bookmarks.filter((b) => b.id !== data);
      await persist();
      break;
    case "clear-data": {
      for (const t of [...tabs]) await destroyView(t.id, t.private);
      favicons.clear();
      for (const ses of sessions) {
        await ses.clearStorageData();
        await ses.clearCache();
        await ses.closeAllConnections();
      }
      tabs = [];
      history = [];
      recentlyClosed.length = 0;
      newTab();
      await persist();
      break;
    }
    case "network": {
      const url = new URL(navigationTarget(data));
      if (!["http:", "https:"].includes(url.protocol)) throw new Error("Introduce un dominio.");
      if (!permitsURL(policy, url.href))
        throw Error("Destino bloqueado por política administrada.");
      const addresses = await dns.lookup(url.hostname, { all: true });
      return {
        hostname: url.hostname,
        protocol: url.protocol,
        addresses,
        note: "Consulta DNS del sistema. No determina si un sitio es seguro.",
      };
    }
    case "studio-ai":
    case "assistant": {
      if (action === "studio-ai" && (!tab || tab.private || policy || tor.enabled)) return null;
      if (!settings.assistantEnabled)
        throw new Error("Activa la conexión local a Ollama en Ajustes.");
      if (typeof data !== "string" || !data.trim() || data.length > 12000)
        throw new Error("Mensaje inválido o demasiado largo.");
      const response = await fetch("http://127.0.0.1:11434/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(60000),
        body: JSON.stringify({
          model: settings.model,
          stream: false,
          messages: [
            {
              role: "system",
              content:
                "Eres el asistente de Siam. Responde en español. No tienes acceso a páginas, archivos ni herramientas; no digas que ejecutaste acciones. Solo recibes este mensaje.",
            },
            { role: "user", content: data },
          ],
        }),
      });
      if (!response.ok)
        throw new Error(`Ollama respondió ${response.status}. Comprueba el modelo instalado.`);
      const result = await response.json();
      if (action === "studio-ai")
        return {
          text: String(result.message?.content || "").slice(0, 16000),
          tokens: Number(result.prompt_eval_count || 0) + Number(result.eval_count || 0),
        };
      return result.message?.content || "El modelo no devolvió texto.";
    }
    default:
      throw new Error("Acción no permitida.");
  }
  if (["new-tab", "close-tab", "navigate", "home"].includes(action)) await persist();
  emit();
  return state();
}
app.whenReady().then(async () => {
  if (!ownsProfile) return;
  try {
    if (!tor.enabled && identityId !== "default") {
      identity = await readIdentity(profileRoot, identityId);
      settings.theme = identity.theme;
    }
    if (!tor.enabled) identities = await listIdentities(profileRoot);
  } catch {
    console.error("No se pudo validar el espacio solicitado. Arranque cancelado.");
    app.exit(1);
    return;
  }
  try {
    trackerBlocker = await loadBundledBlocker(
      undefined,
      app.isPackaged ? path.join(__dirname, "../artifacts") : null,
    );
  } catch {
    console.error(
      "EasyPrivacy no está disponible o no supera su comprobación. Se usa el bloqueo básico de respaldo.",
    );
  }
  let savedTabs = [];
  try {
    const saved = JSON.parse(await fs.readFile(profileFile(), "utf8"));
    if (!saved || typeof saved !== "object" || Array.isArray(saved) || saved.version > 2)
      throw new Error("Formato de perfil no compatible.");
    ({ settings, bookmarks, organizer, history, savedTabs } = cleanProfile({
      ...saved,
      settings: { ...saved.settings, setupComplete: saved.settings?.setupComplete !== false },
    }));
    permissions = cleanPermissions(saved?.permissions);
    blockingExceptions = cleanExceptions(saved?.blockingExceptions);
  } catch (error) {
    if (error.code !== "ENOENT") {
      profileReadable = false;
      storageError =
        "No se pudo leer el perfil guardado. No se modificará; conserva una copia y repara el archivo antes de guardar preferencias.";
    }
  }
  if (process.env.BRUMA_POLICY_FILE) {
    try {
      policy = parsePolicy(JSON.parse(await fs.readFile(process.env.BRUMA_POLICY_FILE, "utf8")));
      settings = managedSettings(policy, settings);
      if (policy.settings.blockTrackers === true) blockingExceptions = [];
      savedTabs = savedTabs.filter((t) => permitsURL(policy, t.url));
    } catch {
      console.error("No se pudo validar la política administrada. Arranque cancelado.");
      app.exit(1);
      return;
    }
  }
  if (tor.enabled) {
    settings = { ...settings, historyDays: 0, restoreTabs: false, assistantEnabled: false };
    savedTabs = [];
    identity = { id: "tor", name: "Tor · sesión temporal", theme: "dusk" };
    identities = [];
    await session.defaultSession.setProxy(proxyConfig(tor.port));
  }
  const layoutArgument = process.argv.find((a) => a.startsWith("--siam-layout="))?.slice(14);
  if (layoutArgument) {
    const preset = SETUP_LAYOUTS.find((p) => p.id === layoutArgument);
    if (!preset) {
      console.error("Disposición no válida");
      app.exit(1);
      return;
    }
    settings = managedSettings(policy, settings, preset.settings);
  }
  if (process.argv.includes("--siam-free-software-only"))
    settings = managedSettings(policy, settings, { freeSoftwareOnly: true });
  if (process.argv.includes("--siam-setup")) settings.setupComplete = false;
  if (!tor.enabled) {
    await vault.load();
    if (!policy || policy.features.extensions) await extensions.restrict(settings.freeSoftwareOnly);
  }
  Menu.setApplicationMenu(null);
  window = new BrowserWindow({
    width: 1440,
    height: 940,
    minWidth: 860,
    minHeight: 640,
    backgroundColor: "#15151b",
    title: `Siam · ${identity.name}`,
    icon: launcherArt(settings.customAppIcon),
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      spellcheck: false,
    },
  });
  let tray;
  const restore = () => {
    if (window.isDestroyed()) return;
    window.restore();
    window.show();
    window.focus();
  };
  window.on("show", () => {
    tray?.destroy();
    tray = null;
  });
  window.on("close", (event) => {
    if (
      quitting ||
      process.platform !== "win32" ||
      !settings.keepIsland ||
      !settings.notchDesktop ||
      settings.activityPlacement === "hidden" ||
      policy ||
      tor.enabled ||
      tabs.some((t) => t.private) ||
      share.snapshot().active ||
      !tabs.length
    )
      return;
    if (!tray) {
      const { Tray } = require("electron");
      const icon = launcherArt(settings.customAppIcon);
      if (icon.isEmpty()) return;
      tray = new Tray(icon.resize({ width: 20, height: 20 }));
      tray.setToolTip("Siam · Isla activa");
      tray.setContextMenu(
        Menu.buildFromTemplate([
          { label: "Abrir Siam", click: restore },
          { type: "separator" },
          { label: "Salir de Siam", click: () => app.quit() },
        ]),
      );
      tray.on("click", restore);
    }
    event.preventDefault();
    vault.lock();
    clearSecretClipboard();
    emit();
    window.hide();
    endPocket();
  });
  window.on("closed", () => tray?.destroy());
  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  window.webContents.on("will-navigate", (event) => event.preventDefault());
  ipcMain.handle("bruma:command", async (event, action, data) => {
    if (event.sender !== window.webContents || event.senderFrame !== window.webContents.mainFrame)
      throw new Error("Origen no autorizado.");
    return command(action, data);
  });
  ipcMain.handle("bruma:media-drop", async (event, paths) => {
    if (event.sender !== window.webContents || event.senderFrame !== window.webContents.mainFrame)
      throw Error("Origen no autorizado.");
    return media.drop(paths);
  });
  newTab();
  require("./floating-notch.cjs")(
    window,
    () => {
      if (pocket) return null;
      const tab = tabs.find((t) => t.id === activeId);
      if (
        !settings.notchDesktop ||
        settings.activityPlacement === "hidden" ||
        !tab ||
        tab.private ||
        policy ||
        tor.enabled
      )
        return null;
      const d = downloads.list().find((x) => !x.private && x.status === "progressing");
      return {
        settings,
        deadline: organizer.focus?.deadline,
        audio: tabs.find((t) => !t.private && t.audible && !t.muted)?.title,
        transfer: d
          ? d.total > 0
            ? Math.floor((d.received / d.total) * 100) + "%"
            : "En curso"
          : "",
      };
    },
    openPocket,
  );
  await window.loadFile(path.join(__dirname, "../dist/index.html"));
  if (savedTabs.length) {
    tabs = [];
    for (const saved of savedTabs) {
      const restored = newTab();
      if (saved === savedTabs.at(-1)) navigate(restored, saved.url);
      else
        Object.assign(restored, {
          url: saved.url,
          title: new URL(saved.url).hostname,
          suspended: true,
        });
    }
  }
  const inputURL = process.argv.find((a) => a.startsWith("--siam-url="))?.slice(11);
  if (inputURL)
    try {
      navigate(
        tabs.find((t) => t.id === activeId),
        inputURL,
      );
    } catch {}
  if (process.argv.includes("--siam-gamer"))
    settings = managedSettings(policy, settings, {
      edition: "gamer",
      theme: "dusk",
      accent: "violet",
    });
  if (
    profileReadable &&
    !tor.enabled &&
    (layoutArgument || process.argv.includes("--siam-free-software-only"))
  )
    await persist();
  emit();
  if (!tor.enabled)
    app.configureHostResolver(require("../core/privacy.cjs").resolverOptions(settings.secureDNS));
  if (tor.enabled) connectTor().catch(() => {});
  const reloadTimer = setInterval(() => {
    const now = Date.now();
    for (const t of tabs) {
      if (
        !t.reloadSeconds ||
        t.private ||
        t.suspended ||
        t.loading ||
        tor.enabled ||
        !/^https?:/.test(t.url)
      )
        continue;
      if (t.reloadAt <= now) {
        t.reloadAt = now + t.reloadSeconds * 1000;
        navigate(t, t.url);
      }
    }
    vault.snapshot();
  }, 1000);
  reloadTimer.unref();
  if (!storageError) saveSoon();
  const retentionTimer = setInterval(() => {
    const retained = cleanHistory(history, settings.historyDays);
    if (retained.length !== history.length) {
      history = retained;
      saveSoon();
      emit();
    }
  }, 60000);
  retentionTimer.unref();
});
let quitting = false;
app.on("before-quit", (event) => {
  if (quitting || !ownsProfile) return;
  event.preventDefault();
  quitting = true;
  share.stop();
  vault.lock();
  torShutdown.abort();
  research.close();
  mollyEngine?.cancel();
  browserImporter.close();
  Promise.all([
    torProcess?.stop(),
    media.dispose(),
    persist(),
    ...[...sessions].filter((s) => s.isPersistent()).map((s) => s.cookies.flushStore()),
  ])
    .catch(() => {})
    .finally(() => app.quit());
});
app.on("window-all-closed", () => app.quit());

app.on("will-quit", () => {
  try {
    mollyEngine?.close();
  } catch {}
  torProcess?.stop();
  if (torDirectory) {
    try {
      fsSync.rmSync(torDirectory, { recursive: true, force: true });
    } catch {}
  }
});
