import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
// Feature tests use an already configured profile. desktop.mjs covers first run.
export async function readyProfile(directory) {
  await mkdir(directory, { recursive: true });
  await writeFile(
    path.join(directory, "preferences.json"),
    JSON.stringify({ version: 2, settings: { setupComplete: true } }),
    { flag: "wx" },
  );
}
