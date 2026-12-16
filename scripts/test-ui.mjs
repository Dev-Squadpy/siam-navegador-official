import { spawn } from "node:child_process";
import { once } from "node:events";
import { chromium } from "@playwright/test";
const server = spawn(
  process.execPath,
  ["node_modules/vite/bin/vite.js", "--host", "127.0.0.1", "--strictPort"],
  { stdio: "inherit" },
);
try {
  let ready = false;
  for (let attempt = 0; attempt < 100; attempt++) {
    if (server.exitCode !== null) throw new Error("Vite exited before readiness.");
    try {
      ready = (await fetch("http://127.0.0.1:5173")).ok;
    } catch {}
    if (ready) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  if (!ready) throw new Error("Vite did not become ready.");
  for (const suite of ["tests/ui.mjs", "tests/ui-productivity.mjs"]) {
    const child = spawn(process.execPath, [suite], {
      stdio: "inherit",
      env: {
        ...process.env,
        CHROMIUM_PATH: process.env.CHROMIUM_PATH || chromium.executablePath(),
      },
    });
    const [code] = await once(child, "exit");
    if (code !== 0) {
      process.exitCode = code ?? 1;
      break;
    }
  }
} finally {
  server.kill();
}
