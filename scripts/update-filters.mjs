import { readFile, writeFile, rename } from "node:fs/promises";
import { createHash } from "node:crypto";
import { MAX_LIST_BYTES, compileRules } from "../core/blocker.cjs";
const commit = process.argv[2];
const kind = process.argv[3] || "easyprivacy";
if (!["easyprivacy", "easylist"].includes(kind)) throw Error("Lista no permitida.");
const title = kind === "easylist" ? "EasyList" : "EasyPrivacy";
if (!/^[a-f0-9]{40}$/.test(commit || ""))
  throw new Error(
    "Uso: npm run filters:update -- <SHA completo gh-pages de easylist/easylist> [easyprivacy|easylist]",
  );
const source = `https://raw.githubusercontent.com/easylist/easylist/${commit}/${kind}.txt`;
const response = await fetch(source, { signal: AbortSignal.timeout(30000), redirect: "error" });
if (!response.ok) throw new Error(`Descarga de ${title}: HTTP ${response.status}`);
const chunks = [];
let bytes = 0;
for await (const chunk of response.body) {
  bytes += chunk.length;
  if (bytes > MAX_LIST_BYTES) throw new Error("La lista supera el límite de 3 MB.");
  chunks.push(chunk);
}
const contents = Buffer.concat(chunks);
const text = contents.toString("utf8");
const version = text.match(/^! Version: (\d+)$/m)?.[1];
const modified = text.match(/^! Last modified: (.+)$/m)?.[1];
if (
  !text.startsWith("[Adblock Plus") ||
  !version ||
  !modified ||
  !text.includes(`! Title: ${title}\n`)
)
  throw new Error(`La respuesta no es una lista ${title} reconocida.`);
const ruleCount = compileRules(text).ruleCount;
if (ruleCount < 1000) throw new Error("La lista está incompleta.");
const manifestPath =
  kind === "easylist" ? "assets/filters/manifest-easylist.json" : "assets/filters/manifest.json";
const previous = await readFile(manifestPath, "utf8")
  .then(JSON.parse)
  .catch((e) => {
    if (e.code !== "ENOENT") throw e;
    return {
      name: title,
      version: "0",
      license: "CC-BY-SA-3.0",
      attribution: "The EasyList authors (https://easylist.to/)",
    };
  });
if (BigInt(version) < BigInt(previous.version))
  throw new Error("Se rechaza una versión de lista anterior.");
const manifest = {
  ...previous,
  version,
  modified,
  commit,
  source,
  sha256: createHash("sha256").update(contents).digest("hex"),
};
// Both files are staged before replacement. A crash between renames is detected by
// the runtime checksum; it uses the visible basic fallback until the pair is repaired.
await writeFile(`assets/filters/${kind}.txt.tmp`, contents);
await writeFile(`${manifestPath}.tmp`, `${JSON.stringify(manifest, null, 2)}\n`);
await rename(`assets/filters/${kind}.txt.tmp`, `assets/filters/${kind}.txt`);
await rename(`${manifestPath}.tmp`, manifestPath);
console.log(
  `${title} ${version}: ${ruleCount} reglas de red. Revisa el diff, ejecuta las pruebas y publica una nueva versión de Bruma.`,
);
