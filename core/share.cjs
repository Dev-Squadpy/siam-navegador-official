const https = require("node:https"),
  crypto = require("node:crypto"),
  os = require("node:os"),
  fs = require("node:fs/promises"),
  path = require("node:path");
const selfsigned = require("selfsigned");
function normalizeControl(value) {
  if (!value || typeof value !== "object") throw Error("Control no válido.");
  const kind = value.kind;
  if (kind === "click") {
    if (![value.x, value.y].every((v) => Number.isFinite(v) && v >= 0 && v <= 1))
      throw Error("Coordenadas no válidas.");
    return { kind, x: value.x, y: value.y };
  }
  if (kind === "wheel") {
    if (![value.dx, value.dy].every((v) => Number.isFinite(v) && Math.abs(v) <= 500))
      throw Error("Desplazamiento no válido.");
    return { kind, dx: value.dx, dy: value.dy };
  }
  if (kind === "text") {
    if (
      typeof value.text !== "string" ||
      !value.text ||
      value.text.length > 256 ||
      /[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(value.text)
    )
      throw Error("Texto no válido.");
    return { kind, text: value.text };
  }
  if (
    kind === "key" &&
    [
      "Enter",
      "Backspace",
      "Tab",
      "Escape",
      "ArrowLeft",
      "ArrowRight",
      "ArrowUp",
      "ArrowDown",
    ].includes(value.key)
  )
    return { kind, key: value.key };
  throw Error("Control no admitido.");
}
function createShare({
  getFrame,
  applyControl,
  changed = () => {},
  assetRoot = path.join(__dirname, "../dist"),
  now = Date.now,
}) {
  let server = null,
    pems = null,
    state = null,
    starting = false,
    generation = 0,
    lastFrame = null,
    lastAt = 0,
    capturing = false;
  const pending = new Map(),
    frames = new Map(),
    rates = new Map();
  let expiry;
  function publicState() {
    if (state && now() >= state.expiresAt) stop();
    return state
      ? {
          active: true,
          scope: state.scope,
          lan: state.lan,
          allowControl: state.allowControl,
          urls: state.urls,
          expiresAt: state.expiresAt,
          fingerprint: state.fingerprint,
          port: state.port,
          pending: [...pending.values()]
            .filter((p) => p.expiresAt > now())
            .map((p) => ({ id: p.id, action: p.action, expiresAt: p.expiresAt })),
          starting,
        }
      : { active: false, starting, pending: [] };
  }
  function stop() {
    generation++;
    clearTimeout(expiry);
    const old = server;
    server = null;
    state = null;
    pending.clear();
    frames.clear();
    rates.clear();
    lastFrame = null;
    pems = null;
    old?.closeAllConnections();
    old?.close();
    changed();
  }
  async function start(options) {
    if (server || starting) throw Error("Ya hay una sesión o inicio en curso.");
    if (options?.consent !== true || !["tab", "browser"].includes(options.scope))
      throw Error("Confirma el alcance de la sesión.");
    const port = options.port === undefined ? 0 : Number(options.port);
    if (!Number.isInteger(port) || (port !== 0 && (port < 1024 || port > 65535)))
      throw Error("Puerto no válido (0 o 1024–65535).");
    starting = true;
    const epoch = ++generation;
    try {
      const ips = [
        "127.0.0.1",
        ...(options.lan === true
          ? Object.values(os.networkInterfaces())
              .flat()
              .filter((i) => i && i.family === "IPv4" && !i.internal)
              .map((i) => i.address)
          : []),
      ];
      const cert = await selfsigned.generate(
        [{ name: "commonName", value: "Siam attended sharing" }],
        {
          keyType: "rsa",
          keySize: 2048,
          algorithm: "sha256",
          notBeforeDate: new Date(now() - 60000),
          notAfterDate: new Date(now() + 3600000),
          extensions: [
            { name: "basicConstraints", cA: false },
            { name: "keyUsage", digitalSignature: true, keyEncipherment: true },
            { name: "extKeyUsage", serverAuth: true },
            {
              name: "subjectAltName",
              altNames: [{ type: 2, value: "localhost" }, ...ips.map((ip) => ({ type: 7, ip }))],
            },
          ],
        },
      );
      if (generation !== epoch) throw Error("Inicio cancelado.");
      const assets = {
        "/": {
          type: "text/html; charset=utf-8",
          body: await fs.readFile(path.join(assetRoot, "share-client.html")),
        },
        "/client.js": {
          type: "text/javascript; charset=utf-8",
          body: await fs.readFile(path.join(assetRoot, "share-client.js")),
        },
        "/client.css": {
          type: "text/css; charset=utf-8",
          body: await fs.readFile(path.join(assetRoot, "share-client.css")),
        },
      };
      const token = crypto.randomBytes(32).toString("base64url"),
        fingerprint = new crypto.X509Certificate(cert.cert).fingerprint256;
      const srv = https.createServer(
        { key: cert.private, cert: cert.cert, minVersion: "TLSv1.2" },
        async (req, res) => {
          const end = (status, body, type = "application/json") => {
            if (!res.headersSent)
              res.writeHead(status, {
                "Content-Type": type,
                "Cache-Control": "no-store",
                "Referrer-Policy": "no-referrer",
                "X-Content-Type-Options": "nosniff",
                "Content-Security-Policy":
                  "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
              });
            res.end(
              typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body),
            );
          };
          try {
            if (server !== srv || !state || now() >= state.expiresAt)
              return end(410, { error: "Sesión finalizada" });
            const hosts = new Set([
              ...ips.map((ip) => `${ip}:${state.port}`),
              `localhost:${state.port}`,
            ]);
            if (
              !hosts.has(req.headers.host) ||
              (req.headers.origin && req.headers.origin !== `https://${req.headers.host}`)
            )
              return end(403, { error: "Origen no permitido" });
            const raw = req.url || "/";
            if (assets[raw] && req.method === "GET")
              return end(200, assets[raw].body, assets[raw].type);
            const supplied = Buffer.from(String(req.headers.authorization || "")),
              expected = Buffer.from(`Bearer ${token}`);
            if (supplied.length !== expected.length || !crypto.timingSafeEqual(supplied, expected))
              return end(401, { error: "Acceso no autorizado" });
            const addr = req.socket.remoteAddress || "",
              rate = rates.get(addr) || { at: now(), n: 0 };
            if (now() - rate.at > 1000) {
              rate.at = now();
              rate.n = 0;
            }
            rate.n++;
            if (rates.size >= 128 && !rates.has(addr)) rates.delete(rates.keys().next().value);
            rates.set(addr, rate);
            if (rate.n > 8) return end(429, { error: "Espera un momento" });
            if (raw === "/status" && req.method === "GET")
              return end(200, {
                scope: state.scope,
                allowControl: state.allowControl,
                expiresAt: state.expiresAt,
              });
            if (raw === "/frame" && req.method === "GET") {
              if (capturing) return end(429, { error: "Captura en curso" });
              if (!lastFrame || now() - lastAt > 900) {
                capturing = true;
                try {
                  const frame = await getFrame(state.scope, state.tabId);
                  if (!state || server !== srv) return end(410, { error: "Sesión finalizada" });
                  if (!frame || frame.bytes.length > 6000000)
                    throw Error("No se puede compartir esta vista.");
                  const id = crypto.randomUUID();
                  lastFrame = { ...frame, id };
                  lastAt = now();
                  frames.set(id, { context: frame.context, at: now() });
                  for (const [key, f] of frames) if (now() - f.at > 10000) frames.delete(key);
                } finally {
                  capturing = false;
                }
              }
              res.setHeader("X-Siam-Frame", lastFrame.id);
              return end(200, lastFrame.bytes, "image/jpeg");
            }
            if (raw === "/control" && req.method === "POST") {
              if (!state.allowControl) return end(403, { error: "Sesión de solo vista" });
              let size = 0;
              const chunks = [];
              for await (const chunk of req) {
                size += chunk.length;
                if (size > 4096) {
                  return end(413, { error: "Solicitud demasiado grande" });
                }
                chunks.push(chunk);
              }
              const value = JSON.parse(Buffer.concat(chunks).toString("utf8")),
                frame = frames.get(value.frame);
              if (!frame || now() - frame.at > 10000)
                return end(409, { error: "La vista cambió; vuelve a capturar" });
              for (const [id, p] of pending) if (p.expiresAt <= now()) pending.delete(id);
              if (pending.size >= 8) return end(429, { error: "Hay solicitudes pendientes" });
              const action = normalizeControl(value.action),
                id = crypto.randomUUID();
              pending.set(id, { id, action, context: frame.context, expiresAt: now() + 15000 });
              changed();
              return end(202, { id, status: "Requiere aprobación local" });
            }
            return end(404, { error: "No encontrado" });
          } catch {
            return end(409, { error: "Vista pausada o solicitud no válida" });
          }
        },
      );
      srv.requestTimeout = 10000;
      srv.headersTimeout = 5000;
      srv.maxConnections = 8;
      await new Promise((resolve, reject) => {
        srv.once("error", reject);
        srv.listen(port, options.lan === true ? "0.0.0.0" : "127.0.0.1", resolve);
      });
      if (generation !== epoch) {
        srv.close();
        throw Error("Inicio cancelado.");
      }
      server = srv;
      pems = cert;
      const actual = srv.address().port;
      state = {
        scope: options.scope,
        tabId: options.tabId,
        lan: options.lan === true,
        allowControl: options.allowControl === true,
        port: actual,
        expiresAt: now() + 900000,
        fingerprint,
        urls: ips.map((ip) => `https://${ip}:${actual}/#${token}`),
      };
      expiry = setTimeout(stop, 900000);
      expiry.unref();
      changed();
      return publicState();
    } finally {
      starting = false;
    }
  }
  return {
    start,
    stop,
    snapshot: publicState,
    certificate: () => pems?.cert,
    async decide(id, approve) {
      const item = pending.get(id);
      pending.delete(id);
      changed();
      if (!item || item.expiresAt <= now()) throw Error("La solicitud expiró o ya se utilizó.");
      if (approve !== true) return;
      if (!state?.allowControl) throw Error("El control fue revocado.");
      await applyControl(item.context, item.action);
    },
  };
}
module.exports = { createShare, normalizeControl };
