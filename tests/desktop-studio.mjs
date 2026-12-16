import { selectSettings } from "./settings-navigation.mjs";
import { readyProfile } from "./desktop-profile.mjs";
import { _electron, expect } from "@playwright/test";
import { mkdtemp, rm, readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
const profile = await mkdtemp(path.join(os.tmpdir(), "siam-av-"));
await readyProfile(profile);
let app;
let page;
try {
  app = await _electron.launch({
    ...(process.env.BRUMA_EXECUTABLE
      ? { executablePath: path.resolve(process.env.BRUMA_EXECUTABLE) }
      : {}),
    args: [
      ...(process.env.BRUMA_EXECUTABLE ? [] : ["."]),
      ...(process.env.SIAM_TEST_DISABLE_WEBGL === "1"
        ? ["--disable-3d-apis", "--disable-webgl", "--disable-gpu", "--disable-software-rasterizer"]
        : []),
      ...(process.platform === "linux" && !process.env.DISPLAY
        ? ["--ozone-platform=headless"]
        : []),
      ...(process.env.SIAM_TEST_SOFTWARE_GPU === "1" ||
      (process.platform === "linux" && !process.env.DISPLAY)
        ? ["--enable-unsafe-swiftshader"]
        : []),
    ],
    env: { ...process.env, BRUMA_DATA_DIR: profile },
  });
  page = await app.firstWindow();
  await expect(page.getByRole("heading", { name: "siam", exact: true })).toBeVisible();
  expect(await page.getByTestId("ambient-audio").evaluate((a) => a.paused)).toBe(true);
  await page.getByRole("button", { name: "Personalizar", exact: true }).click();
  await page.getByRole("button", { name: "Todos los ajustes", exact: true }).click();
  await selectSettings(page, "Colección, shaders y música");
  await expect
    .poll(() => page.locator(".shader-preview").getAttribute("data-shader-state"), {
      timeout: 20000,
    })
    .not.toBe("loading");
  const shaderReady =
    (await page.locator(".shader-preview").getAttribute("data-shader-state")) === "ready";
  if (process.env.SIAM_TEST_DISABLE_WEBGL === "1") expect(shaderReady).toBe(false);
  const frame = page.frameLocator('iframe[title="Vista previa del shader"]');
  const canvas = frame.locator("canvas");
  await expect(canvas).toBeAttached();
  const isolation = await canvas.evaluate(() => {
    let parentBlocked = false,
      storageBlocked = false;
    try {
      void parent.document.body;
    } catch {
      parentBlocked = true;
    }
    try {
      void localStorage.length;
    } catch {
      storageBlocked = true;
    }
    return { parentBlocked, storageBlocked, bridge: typeof window.bruma };
  });
  expect(isolation).toEqual({ parentBlocked: true, storageBlocked: true, bridge: "undefined" });
  if (!shaderReady) {
    expect(
      process.env.SIAM_TEST_ALLOW_NO_WEBGL,
      "GLSL compilation is required unless the runner explicitly validates the no-GPU fallback",
    ).toBe("1");
    await expect(page.locator(".shader-preview .shader-error")).toHaveText(
      "WebGL no está disponible. Puedes usar los fondos CSS.",
    );
    await expect(page.getByRole("button", { name: "Aplicar shader", exact: true })).toBeDisabled();
    expect(await canvas.evaluate((canvas) => canvas.getContext("webgl"))).toBeNull();
    const gpu = await app.evaluate(({ app }) => app.getGPUFeatureStatus());
    expect(gpu.webgl).toMatch(/^disabled/);
    console.log(
      "UNRUN: GPU shader compilation on this explicitly permitted no-WebGL runner; validating opaque-frame isolation, disabled editor, CSS fallback and full audio persistence instead.",
    );
  }
  if (shaderReady) {
    await page
      .getByLabel("Código GLSL")
      .fill("vec3 color(vec2 uv, float t) { return vec3(1.0, 0.0, 0.2); }");
    await expect(page.getByRole("button", { name: "Aplicar shader", exact: true })).toBeEnabled();
    await page.getByRole("button", { name: "Aplicar shader", exact: true }).click();
    await page
      .getByLabel("Código GLSL")
      .fill("vec3 color(vec2 uv, float t) { return syntax_error; }");
    await expect(page.getByRole("button", { name: "Aplicar shader", exact: true })).toBeDisabled();
    await expect(page.locator(".advanced-studio")).toContainText(/syntax_error|undeclared|ERROR/);
  }
  await page
    .getByLabel("Código GLSL")
    .fill("vec3 color(vec2 uv, float t) { while(true) {} return vec3(0.0); }");
  await expect(page.getByRole("button", { name: "Aplicar shader", exact: true })).toBeDisabled();
  await page.getByLabel("Plantilla de shader").selectOption("glacier");
  if (shaderReady)
    await expect(page.getByRole("button", { name: "Aplicar shader", exact: true })).toBeEnabled();
  else
    await expect(page.locator(".shader-preview .shader-error")).toHaveText(
      "WebGL no está disponible. Puedes usar los fondos CSS.",
    );
  await page
    .getByRole("button", { name: "Glaciar", exact: false })
    .filter({ has: page.locator(".siam-logo") })
    .click();
  await expect(page.locator("html")).toHaveAttribute("data-accent", "ocean");
  await expect(page.getByTestId("ambient-audio")).toHaveAttribute("src", /rain\.wav/);
  await page.getByRole("button", { name: "Reproducir música", exact: true }).click();
  await expect.poll(() => page.getByTestId("ambient-audio").evaluate((a) => a.paused)).toBe(false);
  await expect
    .poll(() => page.getByTestId("ambient-audio").evaluate((a) => a.currentTime))
    .toBeGreaterThan(0);
  await page.getByRole("button", { name: "Pausar música", exact: true }).click();
  expect(await page.getByTestId("ambient-audio").evaluate((a) => a.paused)).toBe(true);
  const upload = page.getByLabel("Subir música (MP3, WAV, Ogg, FLAC · 20 MB)");
  await upload.setInputFiles({
    name: "bad.mp3",
    mimeType: "audio/mpeg",
    buffer: Buffer.from("<script>bad</script>"),
  });
  await expect(page.getByRole("status").filter({ hasText: "Usa un archivo MP3" })).toBeVisible();
  await upload.setInputFiles({
    name: "mi-pista.wav",
    mimeType: "audio/wav",
    buffer: await readFile("public/audio/dawn.wav"),
  });
  await expect(page.getByTestId("ambient-audio")).toHaveAttribute("src", /^blob:/);
  await page.getByRole("button", { name: "Reproducir música", exact: true }).click();
  await expect
    .poll(() => page.getByTestId("ambient-audio").evaluate((a) => a.currentTime))
    .toBeGreaterThan(0);
  await page.getByRole("button", { name: "Cerrar panel", exact: true }).click();
  await expect(page.locator(".home-brand .logo-ice")).toBeVisible();
  if (shaderReady) {
    await expect(page.locator(".home .shader-surface iframe")).toBeAttached();
    await expect(page.locator(".home .shader-surface")).toHaveAttribute(
      "data-shader-state",
      "ready",
    );
  } else {
    await expect(page.locator(".home")).toHaveClass(/wallpaper-aurora/);
    await expect(page.locator(".home .shader-surface iframe")).toHaveCount(0);
  }
  await page.screenshot({ path: "artifacts/siam-0.9-home.png" });
  await app.close();
  app = null;
  app = await _electron.launch({
    ...(process.env.BRUMA_EXECUTABLE
      ? { executablePath: path.resolve(process.env.BRUMA_EXECUTABLE) }
      : {}),
    args: [
      ...(process.env.BRUMA_EXECUTABLE ? [] : ["."]),
      ...(process.env.SIAM_TEST_DISABLE_WEBGL === "1"
        ? ["--disable-3d-apis", "--disable-webgl", "--disable-gpu", "--disable-software-rasterizer"]
        : []),
      ...(process.platform === "linux" && !process.env.DISPLAY
        ? ["--ozone-platform=headless"]
        : []),
      ...(process.env.SIAM_TEST_SOFTWARE_GPU === "1" ||
      (process.platform === "linux" && !process.env.DISPLAY)
        ? ["--enable-unsafe-swiftshader"]
        : []),
    ],
    env: { ...process.env, BRUMA_DATA_DIR: profile },
  });
  const restored = await app.firstWindow();
  await expect(restored.getByRole("heading", { name: "siam", exact: true })).toBeVisible();
  await expect(restored.getByTestId("ambient-audio")).toHaveAttribute("src", /^blob:/);
  expect(await restored.getByTestId("ambient-audio").evaluate((a) => a.paused)).toBe(true);
  console.log(
    `PASS: ${shaderReady ? "GLSL compilation and errors" : "verified no-WebGL CSS recovery (GPU compilation unrun)"}, loop rejection, opaque-frame isolation, theme/logo application, built-in and local audio playback, persistence without autoplay.`,
  );
} catch (error) {
  if (page && app) {
    try {
      console.error(
        "SIAM_SHADER_DIAGNOSTIC",
        JSON.stringify({
          status: await page
            .locator(".advanced-studio [role=status], .shader-error")
            .allTextContents(),
          gpu: await app.evaluate(({ app }) => app.getGPUFeatureStatus()),
          frames: page.frames().map((frame) => frame.url()),
        }),
      );
      await page.screenshot({ path: "artifacts/siam-studio-failure.png" });
    } catch (diagnosticError) {
      console.error("Unable to collect shader diagnostic:", diagnosticError.message);
    }
  }
  throw error;
} finally {
  if (app) await app.close();
  await rm(profile, { recursive: true, force: true });
}
