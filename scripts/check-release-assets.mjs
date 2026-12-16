import { readFile, readdir } from "node:fs/promises";
import { validateReleaseAssets } from "../core/release-assets.mjs";
const { version } = JSON.parse(await readFile("package.json", "utf8"));
const names = await readdir("release");
const files = names.filter((name) => /^SHA256SUMS-.*\.txt$/.test(name));
const manifests = Object.fromEntries(
  await Promise.all(files.map(async (name) => [name, await readFile(`release/${name}`, "utf8")])),
);
const required = validateReleaseAssets(version, names, manifests);
console.log(
  `PASS: ${required.length} downloads for Linux x64, Windows x64, macOS Intel and macOS Apple Silicon, each with a unique SHA-256 checksum.`,
);
