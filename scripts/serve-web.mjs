import http from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { mollyAPI } from "./molly-api.mjs";
import { researchAPI } from "./research-api.mjs";
const root = path.resolve("dist"),
  api = researchAPI(),
  molly = mollyAPI();
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".wav": "audio/wav",
};
const server = http.createServer((req, res) =>
  api(req, res, () =>
    molly(req, res, async () => {
      try {
        if (!["GET", "HEAD"].includes(req.method)) {
          res.writeHead(405);
          res.end();
          return;
        }
        const pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
        const filename = path.resolve(root, "." + (pathname === "/" ? "/index.html" : pathname));
        if (!filename.startsWith(root + path.sep) || !(await stat(filename)).isFile()) {
          res.writeHead(404);
          res.end();
          return;
        }
        const data = await readFile(filename);
        res.writeHead(200, {
          "Content-Type": types[path.extname(filename)] || "application/octet-stream",
          "X-Content-Type-Options": "nosniff",
        });
        res.end(req.method === "HEAD" ? undefined : data);
      } catch {
        res.writeHead(404);
        res.end();
      }
    }),
  ),
);
const port = Number(process.env.SIAM_WEB_PORT || 4173);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error("SIAM_WEB_PORT no válido.");
server.listen(port, process.env.SIAM_WEB_HOST || "127.0.0.1", () =>
  console.log(`Siam web listo en el puerto ${port}.`),
);
