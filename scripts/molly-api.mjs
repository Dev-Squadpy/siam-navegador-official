import crypto from "node:crypto";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { createMolly } = require("../core/molly.cjs");
const { extract } = require("../core/extraction.cjs");
export function mollyAPI({ createEngine = () => createMolly() } = {}) {
  const sessions = new Map();
  return async (
    req,
    res,
    next = () => {
      res.writeHead(404);
      res.end();
    },
  ) => {
    const route = req.url?.split("?")[0];
    if (!route?.startsWith("/api/molly/")) return next();
    const send = (status, data, headers = {}) => {
      if (!res.writableEnded) {
        res.writeHead(status, {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff",
          ...headers,
        });
        res.end(JSON.stringify(data));
      }
    };
    try {
      const host = new URL(`http://${req.headers.host}`);
      if (
        !["127.0.0.1", "localhost", "[::1]"].includes(host.hostname) ||
        !["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(req.socket.remoteAddress) ||
        req.headers["sec-fetch-site"] === "cross-site" ||
        (req.headers.origin && req.headers.origin !== host.origin)
      )
        return send(403, {
          error:
            "Molly web requiere el servidor local; usa escritorio para la integración completa",
        });
      const space = String(
        req.headers["x-siam-space"] ||
          new URL(req.url, host).searchParams.get("space") ||
          "default",
      );
      if (!/^(default|[a-f0-9-]{36})$/.test(space))
        return send(400, { error: "Espacio no válido" });
      const cookieName = `siam_molly_${space}`;
      const cookie = new RegExp(`\\b${cookieName}=([a-f0-9]{48})\\b`).exec(
        req.headers.cookie || "",
      )?.[1];
      let s = sessions.get(cookie);
      if (route === "/api/molly/session" && req.method === "GET") {
        for (const [id, old] of sessions)
          if (Date.now() - old.used > 3600000) {
            old.engine.close();
            sessions.delete(id);
          }
        if (!s) {
          if (sessions.size >= 20) return send(429, { error: "Demasiadas sesiones locales" });
          const id = crypto.randomBytes(24).toString("hex");
          s = {
            space,
            engine: createEngine(),
            token: crypto.randomBytes(32).toString("hex"),
            used: Date.now(),
          };
          sessions.set(id, s);
          return send(
            200,
            { token: s.token },
            { "Set-Cookie": `${cookieName}=${id}; HttpOnly; SameSite=Strict; Path=/api/molly/` },
          );
        }
        s.used = Date.now();
        return send(200, { token: s.token });
      }
      if (
        !s ||
        s.space !== space ||
        req.method !== "POST" ||
        req.headers.origin !== host.origin ||
        req.headers["x-siam-molly-token"] !== s.token
      )
        return send(403, { error: "Sesión local no válida" });
      if (!/^application\/json(?:;|$)/i.test(req.headers["content-type"] || ""))
        return send(415, { error: "Se requiere JSON" });
      s.used = Date.now();
      let raw = "";
      for await (const chunk of req) {
        raw += chunk;
        if (Buffer.byteLength(raw) > 2000000)
          return send(413, { error: "Petición demasiado grande" });
      }
      const data = JSON.parse(raw || "{}");
      const commands = {
        state: () => s.engine.snapshot(),
        "provider-save": () => s.engine.saveProvider(data),
        "provider-remove": () => s.engine.removeProvider(data.id),
        models: () => s.engine.models(data.id),
        chat: () => s.engine.chat(data, { privateMode: !!data.privateMode }),
        cancel: () => {
          s.engine.cancel();
          return true;
        },
        history: () => s.engine.history(data.id),
        "chat-delete": () => s.engine.deleteChat(data.id),
        "document-add": () => s.engine.addDocument(data),
        "document-delete": () => s.engine.deleteDocument(data.id),
        "document-get": () => s.engine.document(data.id),
        search: () => s.engine.search(data.text),
        extract: () => extract(data),
      };
      const fn = commands[route.slice("/api/molly/".length)];
      if (!fn) return send(404, { error: "Acción desconocida" });
      send(200, await fn());
    } catch (e) {
      send(400, { error: e.message || "No se pudo completar la operación" });
    }
  };
}
export function mollyPlugin(options) {
  const api = mollyAPI(options);
  return {
    name: "siam-molly-api",
    configureServer(server) {
      server.middlewares.use(api);
    },
    configurePreviewServer(server) {
      server.middlewares.use(api);
    },
  };
}
