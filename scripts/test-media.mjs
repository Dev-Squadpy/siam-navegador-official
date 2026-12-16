import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import path from "node:path";
const require = createRequire(import.meta.url);
const { tools, installYtdlp } = require("../core/media-tools.cjs");
const directory = path.resolve(".bruma-profile/media-tools");
let engines = await tools(directory);
if (!engines.ytdlp) {
  await installYtdlp(directory);
  engines = await tools(directory);
}
if (!engines.ffmpeg || !engines.ytdlp) throw Error("Las pruebas necesitan FFmpeg y yt-dlp.");
const child = spawn(process.execPath, ["tests/desktop-media.mjs"], {
  stdio: "inherit",
  shell: false,
  env: {
    ...process.env,
    ...(path.isAbsolute(engines.ytdlp) ? { SIAM_YTDLP_PATH: engines.ytdlp } : {}),
    ...(path.isAbsolute(engines.ffmpeg) ? { SIAM_FFMPEG_PATH: engines.ffmpeg } : {}),
  },
});
child.on("error", () => {
  process.exitCode = 1;
});
child.on("exit", (code) => {
  process.exitCode = code ?? 1;
});
