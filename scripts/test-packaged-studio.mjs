import { access, readdir } from "node:fs/promises";
import path from "node:path";
import { spawn } from "node:child_process";
import { once } from "node:events";
const entries = await readdir("release");
const macDirectory = process.arch === "arm64" ? "mac-arm64" : "mac";
const binary =
  process.platform === "win32"
    ? "release/win-unpacked/Siam.exe"
    : process.platform === "darwin"
      ? `release/${macDirectory}/Siam.app/Contents/MacOS/Siam`
      : "release/linux-unpacked/siam-browser";
if (process.platform === "darwin" && !entries.includes(macDirectory))
  throw Error(`Missing packaged directory: ${macDirectory}`);
await access(binary);
for (const suite of [
  "tests/desktop-studio.mjs",
  "tests/desktop-workbench.mjs",
  "tests/desktop-utilities.mjs",
  "tests/desktop-control-center.mjs",
]) {
  const child = spawn(process.execPath, [suite], {
    stdio: "inherit",
    env: { ...process.env, BRUMA_EXECUTABLE: path.resolve(binary) },
  });
  child.on("error", (error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
  const [code] = await once(child, "exit");
  if (code !== 0) {
    process.exitCode = code ?? 1;
    break;
  }
}
