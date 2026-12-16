const { boundedIcon, iconCandidates } = require("../core/icons.cjs");

// No page preload or privileged bridge. Resolve links using the document's base URL.
const discovery = `(() => Array.from(document.querySelectorAll('link[rel][href]')).slice(0,64)
  .filter(l => !l.media || matchMedia(l.media).matches)
  .map(l => ({href:l.href,rel:l.rel,sizes:l.getAttribute('sizes'),type:l.type})))()`;

function createFavicons({ BrowserWindow, nativeImage, session, allowed, changed }) {
  const pages = new Map(),
    resources = new Map();
  const ttl = 86400000;
  function put(cache, key, value) {
    cache.delete(key);
    cache.set(key, { value, expires: Date.now() + ttl });
    while (cache.size > 256) cache.delete(cache.keys().next().value);
  }
  function get(cache, key) {
    const entry = cache.get(key);
    if (!entry || entry.expires <= Date.now()) {
      cache.delete(key);
      return "";
    }
    return entry.value;
  }
  // SVG is an image in a disposable renderer with no page scripts, network, preload or profile access.
  // Only its raster pixels ever enter the trusted application UI.
  async function rasterize(bytes, mime) {
    const decoder = new BrowserWindow({
      width: 64,
      height: 64,
      useContentSize: true,
      frame: false,
      show: false,
      transparent: true,
      webPreferences: {
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
        javascript: true,
        offscreen: true,
        backgroundThrottling: false,
        session: session.fromPartition("siam-icon-decoder", { cache: false }),
      },
    });
    decoder.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    const timer = setTimeout(() => {
      if (!decoder.isDestroyed()) decoder.destroy();
    }, 5000);
    try {
      await decoder.loadURL(
        "data:text/html," +
          encodeURIComponent(
            `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; base-uri 'none'; form-action 'none'">`,
          ),
      );
      // Canvas decoding does not depend on a visible/composited window. This fixed
      // routine runs in an isolated world; SVG is never loaded as a document.
      return await decoder.webContents.executeJavaScriptInIsolatedWorld(1004, [
        {
          code: `
        new Promise(resolve => {
          const image = new Image();
          image.onerror = () => resolve("");
          image.onload = () => {
            try {
              const canvas = document.createElement("canvas");
              canvas.width = canvas.height = 64;
              const context = canvas.getContext("2d");
              context.drawImage(image, 0, 0, 64, 64);
              resolve(canvas.toDataURL("image/png"));
            } catch { resolve(""); }
          };
          image.src = ${JSON.stringify(`data:${mime};base64,`)} + ${JSON.stringify(bytes.toString("base64"))};
        })`,
        },
      ]);
    } finally {
      clearTimeout(timer);
      if (!decoder.isDestroyed()) decoder.destroy();
    }
  }
  function attach(tab, wc) {
    // Private sessions never read or populate the normal page/resource caches.
    const cache = tab.private ? new Map() : resources;
    let generation = 0,
      timer,
      stopped = false,
      busy = false,
      again = false,
      forceAgain = false,
      retryAt = 0;
    let signature = "",
      abort;
    const current = (epoch, url) =>
      !stopped && !wc.isDestroyed() && generation === epoch && wc.getURL() === url;
    function reset() {
      generation++;
      abort?.abort();
      signature = "";
      retryAt = 0;
      tab.favicon = "";
    }
    async function refresh(force = false) {
      if (stopped || wc.isDestroyed()) return;
      if (busy) {
        again = true;
        forceAgain ||= force;
        return;
      }
      const pageURL = wc.getURL(),
        epoch = generation;
      if (!/^https?:/.test(pageURL)) return;
      busy = true;
      try {
        const links = await wc.executeJavaScriptInIsolatedWorld(1003, [{ code: discovery }]);
        if (!current(epoch, pageURL)) return;
        const candidates = iconCandidates(links, pageURL).filter((url) =>
          allowed(tab, pageURL, url),
        );
        const next = JSON.stringify([pageURL, candidates]);
        if (!force && signature === next && (!retryAt || Date.now() < retryAt)) return;
        signature = next;
        abort = new AbortController();
        const deadline = setTimeout(() => abort?.abort(), 8000);
        try {
          let value = "";
          for (const url of candidates) {
            if (!current(epoch, pageURL) || abort.signal.aborted) return;
            try {
              // Let Chromium enforce the document's img-src CSP and mixed-content policy,
              // including for CDN icons. No cross-origin DOM access or CORS bypass in the page.
              const permitted = await wc.executeJavaScriptInIsolatedWorld(1003, [
                {
                  code: `new Promise(resolve => { const i = new Image(); const t = setTimeout(() => {i.src='';resolve(false)},1500); i.onload=()=>{clearTimeout(t);resolve(true)}; i.onerror=()=>{clearTimeout(t);resolve(false)}; i.src=${JSON.stringify(url)}; })`,
                },
              ]);
              if (!permitted || !current(epoch, pageURL)) continue;
              const key = `${new URL(pageURL).origin}\n${url}`;
              value = !force && get(cache, key);
              if (!value) {
                // Same browser session/proxy/certificate validation; no service aggregating visits.
                // Redirects are rejected rather than silently fetching an undeclared destination.
                const response = await wc.session.fetch(url, {
                  redirect: "error",
                  cache: force ? "no-cache" : "default",
                  signal: abort.signal,
                  credentials: new URL(url).origin === new URL(pageURL).origin ? "include" : "omit",
                });
                if (!response.ok || !/^image\//i.test(response.headers.get("content-type") || ""))
                  continue;
                const reader = response.body.getReader(),
                  chunks = [];
                let size = 0;
                try {
                  for (;;) {
                    const { done, value: chunk } = await reader.read();
                    if (done) break;
                    size += chunk.length;
                    if (size > 65536) throw Error("Icon too large");
                    chunks.push(Buffer.from(chunk));
                  }
                } finally {
                  await reader.cancel().catch(() => {});
                }
                const bytes = Buffer.concat(chunks);
                if (boundedIcon(bytes)) {
                  const image = nativeImage.createFromBuffer(bytes);
                  if (!image.isEmpty()) value = image.resize({ width: 32, height: 32 }).toDataURL();
                  else value = await rasterize(bytes, "image/x-icon");
                } else if (/^image\/svg\+xml(?:;|$)/i.test(response.headers.get("content-type"))) {
                  value = await rasterize(bytes, "image/svg+xml");
                }
                if (value && current(epoch, pageURL)) put(cache, key, value);
              }
              if (value) break;
            } catch {
              /* Try the next declared candidate, then /favicon.ico. */
            }
          }
          if (current(epoch, pageURL)) {
            tab.favicon = value || "";
            retryAt = value ? 0 : Date.now() + 30000;
            if (!tab.private) put(pages, pageURL, tab.favicon);
            changed(tab, pageURL, tab.favicon);
          }
        } finally {
          clearTimeout(deadline);
        }
      } catch {
        /* The document may have navigated while reading its links. */
      } finally {
        busy = false;
        if (again) {
          again = false;
          const force = forceAgain;
          forceAgain = false;
          schedule(force);
        }
      }
    }
    function schedule(force = false) {
      clearTimeout(timer);
      if (!stopped) timer = setTimeout(() => refresh(force), 100);
    }
    wc.on("did-start-navigation", (_e, _url, inPlace, main) => {
      if (main && !inPlace) reset();
    });
    wc.on("page-favicon-updated", () => {
      schedule(signature !== "");
    });
    wc.on("did-finish-load", () => schedule());
    // Apple Touch icons and media-dependent/dynamically removed links need not emit
    // page-favicon-updated. Poll only bounded metadata, never the document's full HTML.
    const poll = setInterval(() => refresh(), 1500);
    const stop = () => {
      if (stopped) return;
      stopped = true;
      reset();
      clearTimeout(timer);
      clearInterval(poll);
      if (tab.private) cache.clear();
    };
    wc.once("destroyed", stop);
    return { reset, stop };
  }
  return {
    attach,
    snapshot: () => Object.fromEntries([...pages.keys()].map((url) => [url, get(pages, url)])),
    clear: () => {
      pages.clear();
      resources.clear();
    },
  };
}
module.exports = { createFavicons };
