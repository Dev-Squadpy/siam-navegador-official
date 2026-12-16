import { _electron, expect } from "@playwright/test";
import { mkdtemp, rm, mkdir, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
const backend = process.env.SIAM_PROBE_ANGLE || "default";
if (!["default", "gl", "metal", "swiftshader"].includes(backend))
  throw Error("Unknown diagnostic backend");
const profile = await mkdtemp(path.join(os.tmpdir(), "siam-graphics-probe-"));
let app;
const result = { platform: process.platform, arch: process.arch, backend, ready: false };
try {
  const args = [".", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"];
  if (backend !== "default") args.push(`--use-angle=${backend}`);
  app = await _electron.launch({ args, env: { ...process.env, BRUMA_DATA_DIR: profile } });
  const page = await app.firstWindow();
  await page.getByRole("button", { name: "Personalizar", exact: true }).click();
  try {
    await expect(page.getByRole("button", { name: "Aplicar shader", exact: true })).toBeEnabled({
      timeout: 20000,
    });
    result.ready = true;
  } catch {}
  result.status = await page
    .locator(".advanced-studio [role=status],.shader-error")
    .allTextContents();
  result.gpu = await app.evaluate(({ app }) => app.getGPUFeatureStatus());
  const frame = page.frames().find((frame) => frame.url().endsWith("shader-frame.html"));
  if (frame)
    result.renderer = await frame.evaluate(() => {
      const gl = document.querySelector("canvas")?.getContext("webgl");
      if (!gl) return null;
      const debug = gl.getExtension("WEBGL_debug_renderer_info");
      return {
        vendor: gl.getParameter(debug ? debug.UNMASKED_VENDOR_WEBGL : gl.VENDOR),
        renderer: gl.getParameter(debug ? debug.UNMASKED_RENDERER_WEBGL : gl.RENDERER),
      };
    });
} catch (error) {
  result.error = error.message;
} finally {
  if (app) await app.close();
  await rm(profile, { recursive: true, force: true });
}
await mkdir("artifacts", { recursive: true });
await writeFile("artifacts/graphics-probe.json", JSON.stringify(result, null, 2));
console.log("SIAM_GRAPHICS_PROBE", JSON.stringify(result));
