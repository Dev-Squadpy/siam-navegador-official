import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
const script = await readFile("public/shader-frame.js", "utf8");
const css = await readFile("public/shader-frame.css", "utf8");
if (/<\/script/i.test(script) || /<\/style/i.test(css))
  throw Error("Invalid embedded shader frame source.");
const hash = (value) => createHash("sha256").update(value).digest("base64");
// An opaque file: iframe cannot load sibling scripts/styles. Embed only our fixed,
// hash-authorized runtime. User GLSL is delivered as structured postMessage data.
await writeFile(
  "public/shader-frame.html",
  `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'sha256-${hash(script)}'; style-src 'sha256-${hash(css)}'; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'"><style>${css}</style></head><body><canvas aria-hidden="true"></canvas><script>${script}</script></body></html>\n`,
);
