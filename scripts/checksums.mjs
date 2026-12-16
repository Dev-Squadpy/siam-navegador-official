import { readdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
const names = (await readdir("release"))
  .filter((name) => /\.(AppImage|deb|tar\.gz|dmg|zip|exe)$/.test(name))
  .sort();
if (!names.length) throw new Error("No release artifacts found.");
const lines = [];
for (const name of names)
  lines.push(
    `${createHash("sha256")
      .update(await readFile(`release/${name}`))
      .digest("hex")}  ${name}`,
  );
await writeFile("release/SHA256SUMS", `${lines.join("\n")}\n`);
console.log(
  `SHA-256: ${names.length} artifacts. These checksums are not signatures; sign SHA256SUMS for a release.`,
);
