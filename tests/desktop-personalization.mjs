import { selectSettings } from "./settings-navigation.mjs";
import { readyProfile } from "./desktop-profile.mjs";
import { _electron, expect } from "@playwright/test";
import { mkdtemp, rm } from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";
const profile = await mkdtemp(path.join(os.tmpdir(), "siam-studio-"));
await readyProfile(profile);
const server = http.createServer((req, res) => {
  res.setHeader("content-type", "text/html");
  res.end(`<title>Siam fixture</title><h1>Private renderer</h1><p>${req.url}</p>`);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const url = `http://127.0.0.1:${server.address().port}`;
let app;
try {
  async function launch() {
    app = await _electron.launch({
      args: [
        ".",
        ...(process.platform === "linux" && !process.env.DISPLAY
          ? ["--ozone-platform=headless"]
          : []),
      ],
      env: { ...process.env, BRUMA_DATA_DIR: profile },
    });
    return app.firstWindow();
  }
  let page = await launch();
  const command = (action, data) =>
    page.evaluate(([a, d]) => window.bruma.invoke(a, d), [action, data]);
  await expect(page.getByRole("heading", { name: "siam", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Personalizar", exact: true }).click();
  await page.getByRole("button", { name: "Todos los ajustes", exact: true }).click();
  await selectSettings(page, "Inicio y personalización");
  await page.getByLabel("Posición de pestañas").selectOption("vertical");
  await page.getByLabel("Color de acento").selectOption("violet");
  await page.getByLabel("Agrupar pestañas por sitio").click();
  await expect(page.getByLabel("Agrupar pestañas por sitio")).toBeChecked();
  await page.getByLabel("Spotify", { exact: true }).click();
  await expect(page.getByLabel("Spotify", { exact: true })).toBeChecked();
  await page.getByLabel("Fondo de inicio").selectOption("orbit");
  await page.getByLabel("Nombre del buscador").fill("Example search");
  await page
    .getByLabel("URL HTTPS con {searchTerms}")
    .fill("https://example.org/search?q={searchTerms}");
  await page.getByRole("button", { name: "Añadir buscador", exact: true }).click();
  await page.getByLabel("Atajo Nueva pestaña").fill("n");
  await page.getByRole("button", { name: "Guardar atajos", exact: true }).click();
  await page.getByLabel("Sonidos de interfaz").selectOption("glass");
  await page.getByLabel("Asignación de archivos").selectOption("individual");
  const wav = Buffer.alloc(1644);
  wav.write("RIFF");
  wav.writeUInt32LE(wav.length - 8, 4);
  wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(8000, 24);
  wav.writeUInt32LE(16000, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(1600, 40);
  await page
    .getByLabel("Audio Teclas", { exact: true })
    .setInputFiles({ name: "keys.wav", mimeType: "audio/wav", buffer: wav });
  await expect(page.locator(".personalization audio")).toHaveCount(1);
  await expect
    .poll(() =>
      page.locator(".personalization audio").evaluate((a) => {
        a.load();
        return a.error?.code || 0;
      }),
    )
    .toBe(0);
  await page.locator(".personalization audio").evaluate((a) => a.play());
  await expect
    .poll(() => page.locator(".personalization audio").evaluate((a) => a.readyState))
    .toBeGreaterThan(1);
  await page.getByLabel("Avisos de Siam", { exact: true }).click();
  await expect(page.getByLabel("Avisos de Siam", { exact: true })).not.toBeChecked();
  await page.getByRole("button", { name: "Cerrar panel", exact: true }).click();
  await expect(page.locator(".app")).toHaveClass(/layout-vertical/);
  await expect(page.locator("html")).toHaveAttribute("data-accent", "violet");
  await expect(page.getByRole("button", { name: "Abrir Spotify" })).toBeVisible();
  const selected = (await command("state")).settings;
  expect(selected.customSearchEngines).toHaveLength(1);
  await page.keyboard.press(process.platform === "darwin" ? "Meta+n" : "Control+n");
  expect((await command("state")).tabs).toHaveLength(2);
  await command("navigate", url);
  await expect
    .poll(async () => {
      const state = await command("state");
      return state.tabs.find((t) => t.id === state.activeId)?.title;
    })
    .toBe("Siam fixture");
  await page.screenshot({ path: "artifacts/siam-studio-desktop.png" });
  const nativeBounds = await app.evaluate(({ webContents }) =>
    webContents
      .getAllWebContents()
      .find((w) => w.getURL().startsWith("http://127.0.0.1:"))
      ?.getOwnerBrowserWindow()
      .getContentBounds(),
  );
  expect(nativeBounds.width).toBeGreaterThan(200);
  const rendererIsolation = await app.evaluate(async ({ webContents }) =>
    webContents
      .getAllWebContents()
      .find((w) => w.getURL().startsWith("http://127.0.0.1:"))
      .executeJavaScript('typeof window.bruma + ":" + typeof require'),
  );
  expect(rendererIsolation).toBe("undefined:undefined");
  await app.close();
  app = null;
  page = await launch();
  const restored = (await command("state")).settings;
  expect(restored.soundMode).toBe("individual");
  expect(restored.soundFiles.key.name).toBe("keys.wav");
  expect(restored.soundEvents.notification).toBe(false);
  expect(restored.tabLayout).toBe("vertical");
  expect(restored.accent).toBe("violet");
  expect(restored.wallpaper).toBe("orbit");
  expect(restored.sidebar).toEqual(["spotify"]);
  expect(restored.shortcuts.newTab).toBe("n");
  expect(restored.searchEngine).toBe(selected.searchEngine);
  console.log(
    "PASS: Siam studio UI, custom engines, editable shortcuts, vertical tabs with real navigation, renderer isolation and persistence after restart.",
  );
} finally {
  if (app) await app.close();
  await new Promise((r) => server.close(r));
  await rm(profile, { recursive: true, force: true });
}
