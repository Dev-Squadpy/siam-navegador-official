const { BrowserWindow, Menu, dialog, clipboard } = require("electron");
const fs = require("node:fs/promises");
const { safeFilename } = require("./downloads.cjs");
const { localWebURL } = require("../core/organizer.mjs");
const LANGUAGES = {
  es: "Español",
  en: "English",
  pt: "Português",
  fr: "Français",
  de: "Deutsch",
  it: "Italiano",
  ja: "日本語",
  ko: "한국어",
  zh: "中文",
  ru: "Русский",
  ar: "العربية",
  hi: "हिन्दी",
  gn: "Guaraní",
  nl: "Nederlands",
  uk: "Українська",
  pl: "Polski",
  tr: "Türkçe",
};
function translationURL(url, lang, text) {
  if (!Object.hasOwn(LANGUAGES, lang)) throw Error("Idioma no válido.");
  if (text) {
    const u = new URL("https://translate.google.com/");
    u.search = new URLSearchParams({
      sl: "auto",
      tl: lang,
      text: String(text).slice(0, 5000),
      op: "translate",
    }).toString();
    return u.href;
  }
  if (!localWebURL(url)) throw Error("Abre una página HTTP o HTTPS.");
  const u = new URL("https://translate.google.com/translate");
  u.search = new URLSearchParams({ sl: "auto", tl: lang, u: url }).toString();
  return u.href;
}
function createBrowserTools({
  getWindow,
  getTab,
  getTabs,
  getViews,
  getPolicy,
  getShortcuts,
  isTor,
  command,
  notice,
  onFind,
  relayout,
}) {
  const sources = new Map();
  const devices = new Map();
  let saving = false;
  const target = (id) => {
    const tab = id ? getTabs().find((t) => t.id === id) : getTab(),
      wc = tab && getViews().get(tab.id)?.webContents;
    if (!tab || !wc || wc.isDestroyed() || !localWebURL(wc.getURL()))
      throw Error("Abre una página web para usar esta herramienta.");
    return { tab, wc };
  };
  const run = async (data = {}) => {
    const { tab, wc } = target(data.tabId);
    const type = data.type;
    if (
      ["capture", "capture-full", "capture-area", "pdf", "save-page"].includes(type) &&
      getPolicy()?.downloads === false
    )
      throw Error("Guardar archivos está desactivado por la política.");
    if (type === "inspect") {
      wc.openDevTools({ mode: "detach", title: "Siam · Inspector" });
      if (Number.isFinite(data.x) && Number.isFinite(data.y))
        wc.inspectElement(Math.round(data.x), Math.round(data.y));
      return { ok: true };
    }
    if (type === "close-inspector") {
      wc.closeDevTools();
      return { ok: true };
    }
    if (type === "viewport") {
      if (data.width === 0) {
        devices.delete(tab.id);
        wc.disableDeviceEmulation();
      } else {
        const width = Math.round(data.width),
          height = Math.round(data.height);
        if (
          !Number.isFinite(width) ||
          !Number.isFinite(height) ||
          width < 240 ||
          width > 3840 ||
          height < 240 ||
          height > 2160
        )
          throw Error("Dimensiones no válidas.");
        devices.set(tab.id, { width, height });
      }
      relayout();
      return { ok: true };
    }
    if (type === "source") {
      const win = new BrowserWindow({
        parent: getWindow(),
        width: 1000,
        height: 740,
        title: `Código fuente · ${new URL(wc.getURL()).hostname}`,
        webPreferences: {
          session: wc.session,
          sandbox: true,
          contextIsolation: true,
          nodeIntegration: false,
          webSecurity: true,
        },
      });
      const group = sources.get(tab.id) || new Set();
      group.add(win);
      sources.set(tab.id, group);
      win.on("closed", () => group.delete(win));
      win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
      win.webContents.on("will-navigate", (event) => event.preventDefault());
      await win.loadURL(`view-source:${wc.getURL()}`);
      return { ok: true };
    }
    if (type === "dom" || type === "reader") {
      const url = wc.getURL(),
        html = await wc.executeJavaScriptInIsolatedWorld(1004, [
          { code: 'String(document.documentElement?.outerHTML||"").slice(0,2000000)' },
        ]);
      if (wc.isDestroyed() || wc.getURL() !== url) throw Error("La página cambió.");
      if (type === "dom") return { title: tab.title, text: html, url };
      const { extractArticle } = require("../cli/reader.mjs");
      const article = extractArticle(html, url);
      return { title: article.title, text: article.text.slice(0, 60000), url };
    }
    if (type === "find") {
      const text = typeof data.text === "string" ? data.text.slice(0, 250) : "";
      if (!text) {
        wc.stopFindInPage("clearSelection");
        return { ok: true };
      }
      wc.findInPage(text, {
        forward: data.forward !== false,
        findNext: data.next === true,
        matchCase: false,
      });
      return { ok: true };
    }
    if (type === "zoom") {
      const factor = Number(data.factor);
      if (!Number.isFinite(factor) || factor < 0.5 || factor > 2)
        throw Error("El zoom admite 50–200%.");
      wc.setZoomFactor(factor);
      tab.zoom = factor;
      return { ok: true, factor };
    }
    if (type === "print") {
      wc.print({ silent: false, printBackground: true }, (ok) =>
        notice(ok ? "Impresión enviada." : "Impresión cancelada o no disponible."),
      );
      return { ok: true };
    }
    if (type === "pip") {
      const x = Number.isFinite(data.x) ? Math.round(data.x) : null,
        y = Number.isFinite(data.y) ? Math.round(data.y) : null;
      return wc.executeJavaScriptInIsolatedWorld(
        1005,
        [
          {
            code: `(async()=>{const video=${x === null ? '[...document.querySelectorAll("video")].find(v=>v.readyState>=2)' : `document.elementFromPoint(${x},${y})?.closest("video")`};if(!video||!video.requestPictureInPicture)throw Error("No hay un vídeo compatible listo para ventana flotante.");if(document.pictureInPictureElement)await document.exitPictureInPicture();else await video.requestPictureInPicture();return {ok:true};})()`,
          },
        ],
        true,
      );
    }
    if (type === "translate") {
      if (isTor() || tab.private)
        throw Error("La traducción web envía datos a Google; úsala desde una pestaña normal.");
      if (data.consent !== true) throw Error("Confirma enviar la URL o texto a Google Translate.");
      const url = translationURL(wc.getURL(), data.language || "es", data.text);
      await command("new-tab");
      await command("navigate", url);
      return { ok: true };
    }
    if (type === "preview-capture") {
      const image = await wc.capturePage(undefined, { stayHidden: true, stayAwake: true });
      const png = image.toPNG();
      if (image.isEmpty() || png.length > 6000000)
        throw Error("La vista no se puede previsualizar.");
      return {
        url: wc.getURL(),
        tabId: tab.id,
        image: image.toDataURL(),
        size: {
          width: getViews().get(tab.id).getBounds().width,
          height: getViews().get(tab.id).getBounds().height,
        },
      };
    }
    if (["capture", "capture-full", "capture-area", "pdf", "save-page"].includes(type)) {
      if (saving) throw Error("Hay otra operación de guardado en curso.");
      saving = true;
      try {
        const url = wc.getURL();
        let bytes,
          ext = type === "pdf" ? "pdf" : type === "save-page" ? "html" : "png";
        if (type === "capture-full") {
          if (wc.isDevToolsOpened() || wc.debugger.isAttached())
            throw Error("Cierra el inspector antes de capturar la página completa.");
          wc.debugger.attach("1.3");
          try {
            const metrics = await wc.debugger.sendCommand("Page.getLayoutMetrics");
            const size = metrics.cssContentSize || metrics.contentSize;
            const width = Math.ceil(size.width),
              height = Math.ceil(size.height);
            if (
              width < 1 ||
              height < 1 ||
              width > 4096 ||
              height > 16000 ||
              width * height > 16000000
            )
              throw Error("Página demasiado grande para PNG; guarda un PDF.");
            const result = await wc.debugger.sendCommand("Page.captureScreenshot", {
              format: "png",
              captureBeyondViewport: true,
              clip: { x: 0, y: 0, width, height, scale: 1 },
            });
            bytes = Buffer.from(result.data, "base64");
          } finally {
            if (wc.debugger.isAttached()) wc.debugger.detach();
          }
        } else if (type === "capture" || type === "capture-area") {
          let rect;
          if (type === "capture-area") {
            const r = data.rect,
              b = getViews().get(tab.id).getBounds();
            if (
              data.url !== url ||
              !r ||
              !["x", "y", "width", "height"].every((k) => Number.isFinite(r[k])) ||
              r.x < 0 ||
              r.y < 0 ||
              r.width < 1 ||
              r.height < 1 ||
              r.x + r.width > b.width ||
              r.y + r.height > b.height
            )
              throw Error("Selecciona un área válida de la vista actual.");
            rect = Object.fromEntries(Object.entries(r).map(([k, v]) => [k, Math.round(v)]));
          }
          bytes = (await wc.capturePage(rect, { stayHidden: true, stayAwake: true })).toPNG();
        } else if (type === "pdf")
          bytes = await wc.printToPDF({ printBackground: true, preferCSSPageSize: true });
        if (bytes && bytes.length > 64000000) throw Error("El archivo supera 64 MB.");
        const chosen = await dialog.showSaveDialog(getWindow(), {
          title: type === "save-page" ? "Guardar página HTML" : "Guardar captura o documento",
          defaultPath: `${safeFilename(tab.title || "Siam")}.${ext}`,
          filters: [{ name: ext.toUpperCase(), extensions: [ext] }],
          properties: ["showOverwriteConfirmation"],
        });
        if (chosen.canceled || !chosen.filePath) return { canceled: true };
        if (wc.isDestroyed() || wc.getURL() !== url)
          throw Error("La página cambió; vuelve a guardar.");
        if (type === "save-page") await wc.savePage(chosen.filePath, "HTMLComplete");
        else await fs.writeFile(chosen.filePath, bytes, { mode: 0o600 });
        notice("Archivo guardado.");
        return { ok: true };
      } finally {
        saving = false;
      }
    }
    throw Error("Herramienta no disponible.");
  };
  function attach(tab, wc) {
    wc.on("found-in-page", (_event, result) =>
      onFind({ tabId: tab.id, active: result.activeMatchOrdinal, matches: result.matches }),
    );
    wc.on("before-input-event", (event, input) => {
      if (input.type !== "keyDown") return;
      const mod = input.control || input.meta,
        key = input.key.toLowerCase();
      if (mod && Object.values(getShortcuts?.() || {}).includes(key)) return;
      let type;
      if (input.key === "F12" || (mod && input.shift && key === "i")) type = "inspect";
      if (mod && !input.shift && key === "u") type = "source";
      if (mod && !input.shift && key === "p") type = "print";
      if (mod && !input.shift && key === "s") type = "save-page";
      if (mod && !input.shift && key === "f") {
        event.preventDefault();
        getWindow().webContents.focus();
        getWindow().webContents.send("bruma:shortcut", "tools");
        return;
      }
      if (mod && ["+", "=", "-", "0"].includes(key)) {
        event.preventDefault();
        run({
          tabId: tab.id,
          type: "zoom",
          factor:
            key === "0"
              ? 1
              : Math.max(0.5, Math.min(2, wc.getZoomFactor() + (key === "-" ? -0.1 : 0.1))),
        }).catch((e) => notice(e.message));
        return;
      }
      if (type) {
        event.preventDefault();
        run({ type, tabId: tab.id }).catch((e) => notice(e.message));
      }
    });
    wc.on("context-menu", (_event, p) => {
      const safe = (fn) => () =>
        Promise.resolve()
          .then(fn)
          .catch((e) => notice(e.message));
      const tool = (type) => safe(() => run({ type, tabId: tab.id, x: p.x, y: p.y }));
      const open = (url) =>
        safe(async () => {
          if (!localWebURL(url)) throw Error("Dirección no compatible.");
          await command("new-tab", { private: tab.private });
          await command("navigate", url);
        });
      const menu = [];
      if (p.isEditable)
        menu.push(
          { role: "undo", label: "Deshacer" },
          { role: "redo", label: "Rehacer" },
          { type: "separator" },
          { role: "cut", label: "Cortar" },
          { role: "copy", label: "Copiar" },
          { role: "paste", label: "Pegar" },
          { role: "selectAll", label: "Seleccionar todo" },
        );
      else if (p.selectionText)
        menu.push(
          { label: "Copiar selección", click: () => clipboard.writeText(p.selectionText) },
          {
            label: "Guardar selección como nota",
            enabled: !tab.private && !isTor(),
            click: safe(() => {
              getWindow().webContents.send("bruma:selection-note", {
                text: p.selectionText.slice(0, 12000),
                url: wc.getURL(),
                title: tab.title,
              });
              getWindow().webContents.focus();
            }),
          },
        );
      if (localWebURL(p.linkURL))
        menu.push(
          { type: "separator" },
          { label: "Abrir enlace en pestaña nueva", click: open(p.linkURL) },
          { label: "Copiar dirección del enlace", click: () => clipboard.writeText(p.linkURL) },
        );
      if (p.mediaType === "image")
        menu.push(
          { type: "separator" },
          { label: "Copiar imagen", click: () => wc.copyImageAt(p.x, p.y) },
          {
            label: "Guardar imagen como…",
            enabled: !!localWebURL(p.srcURL) && getPolicy()?.downloads !== false,
            click: safe(() => {
              if (!localWebURL(p.srcURL)) throw Error("Imagen no compatible.");
              wc.downloadURL(p.srcURL);
            }),
          },
          {
            label: "Abrir imagen en pestaña nueva",
            enabled: !!localWebURL(p.srcURL),
            click: open(p.srcURL),
          },
        );
      if (p.mediaType === "video") menu.push({ label: "Vídeo flotante", click: tool("pip") });
      menu.push(
        { type: "separator" },
        {
          label: "Atrás",
          enabled: wc.navigationHistory.canGoBack(),
          click: () => wc.navigationHistory.goBack(),
        },
        {
          label: "Adelante",
          enabled: wc.navigationHistory.canGoForward(),
          click: () => wc.navigationHistory.goForward(),
        },
        { label: "Recargar", click: () => wc.reload() },
        { label: "Imprimir…", click: tool("print") },
        { label: "Guardar página como…", click: tool("save-page") },
        { label: "Capturar vista…", click: tool("capture") },
        { type: "separator" },
        { label: "Ver código fuente", click: tool("source") },
        { label: "Inspeccionar elemento", click: tool("inspect") },
      );
      Menu.buildFromTemplate(menu).popup({ window: getWindow() });
    });
  }
  return {
    run,
    attach,
    layout(rect) {
      const area = { ...rect };
      for (const [id, size] of devices) {
        const wc = getViews().get(id)?.webContents;
        if (!wc || wc.isDestroyed()) continue;
        wc.enableDeviceEmulation({
          screenPosition: "desktop",
          screenSize: size,
          viewPosition: { x: 0, y: 0 },
          deviceScaleFactor: 1,
          viewSize: size,
          scale: Math.min(1, area.width / size.width, area.height / size.height),
        });
      }
      return area;
    },
    cleanup(id) {
      devices.delete(id);
      for (const win of sources.get(id) || []) if (!win.isDestroyed()) win.close();
      sources.delete(id);
    },
  };
}
module.exports = { createBrowserTools, translationURL, LANGUAGES };
