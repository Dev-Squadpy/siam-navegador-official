import { readFile, readdir, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
const lock = JSON.parse(await readFile("package-lock.json", "utf8"));
const sections = [
  "Siam: third-party notices",
  "AndroidX WebKit 1.16.0 (Android Open Source Project) and Kotlin stdlib 2.1.20 (JetBrains and contributors), Apache-2.0. https://developer.android.com/jetpack/androidx/releases/webkit https://github.com/JetBrains/kotlin",
  await readFile("assets/apache-2.0.txt","utf8"),
  "Electron/Chromium notices are distributed alongside the executable as LICENSE.electron.txt and LICENSES.chromium.html.",
];
let collected = 0;
for (const [location, metadata] of Object.entries(lock.packages)) {
  if (!location || metadata.dev) continue;
  let pkg;
  try {
    pkg = JSON.parse(await readFile(path.join(location, "package.json"), "utf8"));
  } catch (error) {
    if (metadata.optional && error.code === "ENOENT") continue;
    throw error;
  }
  collected++;
  const files = (await readdir(location)).filter(
    (name) =>
      /^(licen[cs]e|copying|notice)([.-]|$)/i.test(name) ||
      /^ffmpeg\.(LICENSE|README)$/i.test(name),
  );
  if (!files.length && pkg.name === "saxes" && pkg.version === "6.0.0") {
    sections.push(
      `\nsaxes@6.0.0 (ISC)\n${await readFile("docs/licenses/saxes-6.0.0.txt", "utf8")}`,
    );
    continue;
  }
  if (!files.length && pkg.name.startsWith("@img/sharp-libvips-") && pkg.version === "1.3.4") {
    sections.push(
      `\n${pkg.name}@${pkg.version} (LGPL-3.0-or-later; upstream component notices follow)`,
    );
    for (const name of ["README.md", "versions.json"])
      sections.push(await readFile(path.join(location, name), "utf8"));
    for (const name of ["libvips-LGPL-3.txt", "libvips-GPL-3.txt", "sharp-libvips-Apache-2.0.txt"])
      sections.push(await readFile(path.join("docs/licenses", name), "utf8"));
    continue;
  }
  if (!files.length && pkg.name.startsWith("@napi-rs/canvas-") && pkg.version === "1.1.0") {
    sections.push(
      `\n${pkg.name}@${pkg.version} (MIT; platform binary of @napi-rs/canvas)`,
      await readFile("node_modules/@napi-rs/canvas/LICENSE", "utf8"),
    );
    continue;
  }
  if (
    !files.length &&
    ((pkg.name === "agent-base" && pkg.version === "6.0.2") ||
      (pkg.name === "https-proxy-agent" && pkg.version === "5.0.1"))
  ) {
    const readme = await readFile(path.join(location, "README.md"), "utf8");
    if (!readme.includes("Permission is hereby granted"))
      throw Error(`Missing MIT notice: ${pkg.name}`);
    sections.push(
      `\n${pkg.name}@${pkg.version} (MIT; full license is in the package README)`,
      readme,
    );
    continue;
  }
  if (!files.length && pkg.name === "@tesseract.js-data/spa") {
    sections.push(
      pkg.name + " " + pkg.version,
      await readFile("src/island/tessdata.txt", "utf8"),
      await readFile("src/island/tessdata_fast.txt", "utf8"),
    );
    continue;
  }
  if (!files.length && pkg.name === "tr46" && pkg.version === "0.0.3") {
    sections.push("tr46 0.0.3 MIT", await readFile("node_modules/tr46/LICENSE.md", "utf8"));
    continue;
  }
  if (!files.length) throw new Error(`Missing license text: ${pkg.name}`);
  sections.push(
    `\n${pkg.name}@${pkg.version} (${metadata.license || pkg.license || "See notices"})`,
  );
  for (const file of files) {
    sections.push(`--- ${file} ---\n${await readFile(path.join(location, file), "utf8")}`);
  }
}
sections.push(
  "IslandCN · path.ts · https://github.com/opencoredev/islandcn",
  await readFile("src/island/LICENSE-IslandCN.txt", "utf8"),
);
sections.push(
  "Whisper tiny · Xenova/whisper-tiny @ 5332fcc35e32a33b86612b9a57a89be7906102b1",
  await readFile("public/models/WHISPER-LICENSE.txt", "utf8"),
  "Transformers.js",
  await readFile("node_modules/@huggingface/transformers/LICENSE", "utf8"),
  "ONNX Runtime Web",
  await readFile("public/models/ONNX-LICENSE.txt", "utf8"),
);
sections.push(await readFile("assets/filters/NOTICE.txt", "utf8"));
sections.push(await readFile("public/icons/NOTICE.txt", "utf8"));
await mkdir("artifacts", { recursive: true });
await writeFile("artifacts/THIRD_PARTY_NOTICES.txt", sections.join("\n\n"));
console.log(`License notices collected for ${collected} production packages.`);
