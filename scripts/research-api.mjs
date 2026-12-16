import crypto from "node:crypto";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { createResearchEngine } = require("../core/research-engine.cjs");
export function researchAPI({
  engine = createResearchEngine(),
  origin = process.env.SIAM_WEB_ORIGIN,
} = {}) {
  const token = crypto.randomBytes(32).toString("hex");
  return async (
    req,
    res,
    next = () => {
      res.statusCode = 404;
      res.end();
    },
  ) => {
    const pathname = req.url?.split("?")[0];
    if (!pathname?.startsWith("/api/research/")) return next();
    const respond = (status, data) => {
      if (res.writableEnded || res.destroyed) return;
      res.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      });
      res.end(JSON.stringify(data));
    };
    try {
      const host = new URL(`http://${req.headers.host}`),
        configured = origin ? new URL(origin) : null;
      const local = ["localhost", "127.0.0.1", "[::1]"].includes(host.hostname);
      if (
        local &&
        !configured &&
        !["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(req.socket.remoteAddress)
      )
        return respond(403, { error: "Configura SIAM_WEB_ORIGIN para acceso remoto." });
      const expected = configured?.origin || (local ? host.origin : null);
      if (
        !expected ||
        (configured && host.host !== configured.host) ||
        (req.headers.origin && req.headers.origin !== expected) ||
        req.headers["sec-fetch-site"] === "cross-site"
      )
        return respond(403, { error: "Origen no autorizado." });
      if (req.method === "GET" && pathname === "/api/research/session")
        return respond(200, { token, tools: ["dns", "rdap", "tls"] });
      if (
        req.method !== "POST" ||
        req.headers["x-siam-research-token"] !== token ||
        req.headers.origin !== expected
      )
        return respond(403, { error: "Sesión de investigación no válida." });
      if (!/^application\/json(?:;|$)/i.test(req.headers["content-type"] || ""))
        return respond(415, { error: "Se requiere JSON." });
      let body = "";
      for await (const chunk of req) {
        body += chunk;
        if (Buffer.byteLength(body) > 10000)
          return respond(413, { error: "Petición demasiado grande." });
      }
      const data = JSON.parse(body);
      if (pathname === "/api/research/cancel") {
        engine.cancel(data.id);
        return respond(200, { cancelled: true });
      }
      if (pathname !== "/api/research/run") return respond(404, { error: "Ruta desconocida." });
      const abort = new AbortController();
      const close = () => {
        if (!res.writableEnded) abort.abort();
      };
      res.on("close", close);
      try {
        respond(200, await engine.run(data, abort.signal));
      } finally {
        res.removeListener("close", close);
      }
    } catch (e) {
      respond(400, { error: e.message || "No se pudo completar la consulta." });
    }
  };
}
export function researchPlugin(options) {
  const api = researchAPI(options);
  return {
    name: "siam-research-api",
    configureServer(server) {
      server.middlewares.use(api);
    },
    configurePreviewServer(server) {
      server.middlewares.use(api);
    },
  };
}
