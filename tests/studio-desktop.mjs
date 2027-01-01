import { _electron } from "playwright";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
if (process.platform !== "win32") throw Error("Windows only");
const temp = await mkdtemp(path.join(os.tmpdir(), "siam-widget-test-"));
let app;
try {
  app = await _electron.launch({
    ...(process.env.BRUMA_EXECUTABLE
      ? { executablePath: path.resolve(process.env.BRUMA_EXECUTABLE) }
      : {}),
    chromiumSandbox: true,
    args: [...(process.env.BRUMA_EXECUTABLE ? [] : ["."]), "--ozone-platform=headless"],
    env: { ...process.env, BRUMA_DATA_DIR: temp },
    timeout: 40000,
  });
  const page = await app.firstWindow();
  page.setDefaultTimeout(12000);
  page.on("pageerror", (e) => console.error(e.message));
  const cmd = (name, data) => page.evaluate(([a, d]) => window.bruma.invoke(a, d), [name, data]);
  await page.getByText("Contraseñas y perfiles", { exact: false }).first().click();
  await page.getByText("Contraseñas · Exportar una copia cifrada").click();
  console.log("Setup export available");
  await cmd("settings", {
    setupComplete: true,
    freeSoftwareOnly: false,
    notchDesktop: true,
    keepIsland: true,
    activityPlacement: "top",
  });
  const ticket = await cmd("extensions-store", { id: "reading" });
  assert.equal(ticket.name, "Lectura cómoda");
  await cmd("extensions-install", { ticket: ticket.ticket });
  const state = await cmd("state");
  const entry = state.extensions.entries.find((x) => x.name === ticket.name);
  assert.equal(entry.status, "enabled");
  await cmd("extensions-remove", entry.id);
  console.log("Installed and removed catalog extension");
  assert.equal(state.settings.keepIsland, true);
  await app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()
      .find((w) => w.webContents.getURL().startsWith("file:"))
      .close(),
  );
  await new Promise((resolve) => setTimeout(resolve, 1800));
  const result = await app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows().map((w) => ({
      visible: w.isVisible(),
      floating: w.isAlwaysOnTop(),
    })),
  );
  assert.ok(result.some((x) => x.visible && x.floating));
  assert.ok(result.some((x) => !x.visible && !x.floating));
  await app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()
      .find((w) => w.isAlwaysOnTop())
      .emit("focus"),
  );
  const picker = page.getByLabel("Widget", { exact: true });
  await page.locator(".si-week").waitFor({ state: "visible" });
  const dots = page.locator(".si-year");
  assert.match(await dots.innerText(), /Día/);
  await dots.click();
  assert.match(await dots.innerText(), /Mes/);
  if (process.env.SIAM_ISLAND_SCREEN)
    await page.screenshot({ path: process.env.SIAM_ISLAND_SCREEN });
  await page.getByRole("button", { name: "Abrir agenda" }).click();
  assert.equal(await picker.inputValue(), "agenda");
  await page.getByRole("button", { name: "Resumen", exact: true }).click();
  await picker.selectOption("tasks");
  assert.ok((await picker.locator("option").count()) >= 60);
  await page.getByLabel("Siguiente", { exact: true }).first().click();
  await page.getByLabel("Abrir Siam", { exact: true }).click();
  await page.locator(".pocket").waitFor({ state: "detached" });
  console.log("Tray + floating notch OK");
} finally {
  if (app) await app.close();
  await rm(temp, { recursive: true, force: true, maxRetries: 3 });
}
