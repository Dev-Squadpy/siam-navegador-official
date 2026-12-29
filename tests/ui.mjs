import { selectSettings } from "./settings-navigation.mjs";
import AxeBuilder from "@axe-core/playwright";
import { chromium, expect } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  headless: true,
});
const context = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
  reducedMotion: "reduce",
});
const page = await context.newPage();
page.setDefaultTimeout(10000);
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
try {
  await page.goto(process.env.BRUMA_TEST_URL || "http://127.0.0.1:5173");
  await expect(page.getByRole("heading", { name: "siam", exact: true })).toBeVisible();
  if (!process.env.BRUMA_TEST_URL) {
    const converted = await page.evaluate(async () => {
      const { runtime } = await import("/core/runtime.mjs");
      return runtime()?.convert(14, 0, 100);
    });
    expect(converted).toBe(212);
  }
  await page.getByLabel("Buscador", { exact: true }).selectOption("google");
  await page.getByRole("textbox", { name: "Buscar en Internet" }).fill("bruma & privacidad");
  await page.getByRole("button", { name: "Buscar", exact: true }).click();
  await expect(page.getByRole("link", { name: "Abrir en el navegador actual" })).toHaveAttribute(
    "href",
    "https://www.google.com/search?q=bruma%20%26%20privacidad",
  );
  await page.getByRole("button", { name: "Volver a inicio" }).click();
  await page.reload();
  await expect(page.getByLabel("Buscador", { exact: true })).toHaveValue("google");
  await page.getByRole("textbox", { name: "Dirección web" }).fill("otra búsqueda");
  await page.getByRole("textbox", { name: "Dirección web" }).press("Enter");
  await expect(page.getByRole("link", { name: "Abrir en el navegador actual" })).toHaveAttribute(
    "href",
    "https://www.google.com/search?q=otra%20b%C3%BAsqueda",
  );
  await page.getByRole("button", { name: "Volver a inicio" }).click();
  await page.getByLabel("Buscador", { exact: true }).selectOption("duckduckgo");
  await page.getByRole("button", { name: "Añadir", exact: true }).click();
  await page.getByRole("textbox", { name: "Nombre", exact: true }).fill("Mi proyecto");
  await page
    .getByRole("textbox", { name: "Dirección", exact: true })
    .fill("https://example.com/project");
  await page.getByRole("button", { name: "Guardar marcador", exact: true }).last().click();
  await expect(page.getByRole("button", { name: /Mi proyecto example.com/ })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: /Mi proyecto example.com/ })).toBeVisible();
  await page.getByRole("button", { name: "Personalizar", exact: true }).click();
  await page.getByRole("button", { name: "Todos los ajustes", exact: true }).click();
  await selectSettings(page, "Apariencia");
  await page.getByRole("button", { name: "Bosque", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "forest");
  await page.getByRole("button", { name: "Cerrar panel" }).click();
  await page.getByRole("button", { name: "Opciones del navegador" }).click();
  const menuAudit = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(
    menuAudit.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) })),
  ).toEqual([]);
  await page.getByRole("button", { name: "Herramientas", exact: true }).click();
  await page.getByRole("button", { name: "Abrir asistente", exact: true }).click();
  await page.getByRole("textbox", { name: "Mensaje al asistente" }).fill("tema Anochecer");
  await page.getByRole("button", { name: "Enviar mensaje" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dusk");
  await expect(page.getByText("Listo. Tu espacio ahora usa el tema Anochecer.")).toBeVisible();
  await page.getByRole("textbox", { name: "Mensaje al asistente" }).fill("nueva pestaña privada");
  await page.getByRole("button", { name: "Enviar mensaje" }).click();
  await expect(page.locator(".tab")).toHaveCount(1);
  await expect(
    page.getByText(
      "No se pudo abrir una sesión privada. Usa la aplicación de Siam para Windows o Android.",
      { exact: true },
    ),
  ).toBeVisible();
  await page.getByRole("button", { name: "Cerrar panel" }).click();
  await page.getByRole("textbox", { name: "Buscar en Internet" }).fill("navegadores libres");
  await page.getByRole("button", { name: "Buscar", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Tu destino está listo" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Abrir en el navegador actual" })).toHaveAttribute(
    "href",
    "https://duckduckgo.com/?q=navegadores%20libres",
  );
  await page.getByRole("button", { name: "Volver a inicio" }).click();
  await page.getByRole("textbox", { name: "Dirección web" }).fill("javascript:alert(1)");
  await page.getByRole("textbox", { name: "Dirección web" }).press("Enter");
  await expect(page.getByRole("status")).toContainText("Solo se permiten");
  await page.getByRole("button", { name: "Cerrar aviso" }).click();
  await page.getByRole("textbox", { name: "Dirección web" }).fill("");
  await mkdir("artifacts", { recursive: true });
  await page.getByRole("button", { name: "Opciones del navegador" }).click();
  await page.getByRole("button", { name: "Marcadores", exact: true }).click();
  await page.getByLabel("Carpeta de Mi proyecto").fill("Trabajo");
  await page.getByLabel("Buscar marcadores").click();
  await page.getByLabel("Buscar marcadores").fill("no-existe");
  await expect(page.getByText("No hay coincidencias", { exact: true })).toBeVisible();
  await page.getByLabel("Buscar marcadores").fill("Mi proyecto");
  await page.getByLabel("Filtrar carpeta").selectOption("Trabajo");
  await expect(page.getByLabel("Carpeta de Mi proyecto")).toHaveValue("Trabajo");
  // Verify focus containment and Escape restoration for keyboard-only use.
  await page.getByLabel("Cerrar panel").focus();
  await page.keyboard.press("Shift+Tab");
  expect(await page.evaluate(() => !!document.activeElement.closest('[role="dialog"]'))).toBe(true);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.reload();
  await page.getByRole("button", { name: "Opciones del navegador" }).click();
  await page.getByRole("button", { name: "Marcadores", exact: true }).click();
  await expect(page.getByLabel("Carpeta de Mi proyecto")).toHaveValue("Trabajo");
  const bookmarkAudit = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(
    bookmarkAudit.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) })),
  ).toEqual([]);
  await page.keyboard.press("Escape");
  const homeAudit = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(
    homeAudit.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) })),
  ).toEqual([]);
  for (const theme of ["Claro", "Bosque", "Duna", "Anochecer"]) {
    await page.getByRole("button", { name: "Personalizar", exact: true }).click();
    await page.getByRole("button", { name: "Todos los ajustes", exact: true }).click();
    await selectSettings(page, "Apariencia");
    await page.getByRole("button", { name: theme, exact: true }).click();
    const settingsAudit = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(
      settingsAudit.violations.map((v) => ({
        theme,
        id: v.id,
        nodes: v.nodes.map((n) => n.target),
      })),
    ).toEqual([]);
    await page.keyboard.press("Escape");
    const themeAudit = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(
      themeAudit.violations.map((v) => ({ theme, id: v.id, nodes: v.nodes.map((n) => n.target) })),
    ).toEqual([]);
  }
  await page.getByRole("button", { name: "Protección de privacidad", exact: true }).click();
  await expect(
    page.getByText("Esta vista web no bloquea solicitudes del navegador anfitrión.", {
      exact: false,
    }),
  ).toBeVisible();
  const privacyAudit = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(
    privacyAudit.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) })),
  ).toEqual([]);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Personalizar", exact: true }).click();
  await page.getByRole("button", { name: "Todos los ajustes", exact: true }).click();
  await selectSettings(page, "Apariencia");
  await page.getByRole("button", { name: "Claro", exact: true }).click();
  await page.keyboard.press("Escape");
  await page.screenshot({
    path: "artifacts/bruma-desktop.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole("heading", { name: "siam", exact: true })).toBeVisible();
  const overflowing = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  expect(overflowing).toBe(false);
  await page.screenshot({ path: "artifacts/bruma-mobile.png", fullPage: true });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.getByRole("button", { name: "Personalizar", exact: true }).click();
  await page.getByRole("button", { name: "Todos los ajustes", exact: true }).click();
  await selectSettings(page, "Inicio y personalización");
  const modInput = page.getByLabel("Importar mod Siam");
  await modInput.setInputFiles({
    name: "unsafe.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({ format: "siam-theme", version: 1, appearance: { blockTrackers: false } }),
    ),
  });
  await expect(page.locator(".toast")).toContainText("Solo se admite apariencia");
  await expect(page.getByRole("button", { name: "Aplicar mod", exact: true })).toHaveCount(0);
  await modInput.setInputFiles({
    name: "safe.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        format: "siam-theme",
        version: 1,
        appearance: { theme: "forest", accent: "violet", wallpaper: "orbit" },
      }),
    ),
  });
  await expect(page.getByText("Revisar mod", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Aplicar mod", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-accent", "violet");
  const studioAudit = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(
    studioAudit.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) })),
  ).toEqual([]);
  await page.getByLabel("Posición de pestañas").selectOption("vertical");
  await page.keyboard.press("Escape");
  await page.reload();
  await expect(page.locator(".app")).toHaveClass(/layout-vertical/);
  await expect(page.locator(".home")).toHaveClass(/wallpaper-orbit/);
  await page.screenshot({ path: "artifacts/siam-studio.png", fullPage: true });
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(
    await page.locator(".home").evaluate((e) => getComputedStyle(e, "::before").animationName),
  ).toBe("none");
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
  await page.screenshot({ path: "artifacts/siam-studio-mobile.png", fullPage: true });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.evaluate(() => {
    const key = "bruma-preferences";
    const saved = JSON.parse(localStorage.getItem(key));
    saved.settings.historyDays = 7;
    saved.history = [
      { url: "https://example.com/history", title: "Temporal", visitedAt: Date.now() },
    ];
    localStorage.setItem(key, JSON.stringify(saved));
  });
  await page.reload();
  await page.getByRole("button", { name: "Protección de privacidad", exact: true }).click();
  await page.getByRole("button", { name: "Borrar historial de Siam", exact: true }).click();
  await page
    .getByRole("button", { name: "Sí, borrar datos y cerrar pestañas", exact: true })
    .click();
  await expect(page.locator(".toast")).toContainText("Historial local de Siam eliminado");
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem("bruma-preferences")).history),
  ).toEqual([]);
  await expect(page.getByRole("button", { name: /Mi proyecto example.com/ })).toBeVisible();
  expect(errors).toEqual([]);
  console.log(
    "PASS: home, bookmarks + persistence, themes, local commands, private tabs, navigation handoff, unsafe URL rejection, responsive layout, bookmark folders and search, keyboard focus, axe accessibility, mod validation/import, vertical layout persistence and reduced motion; no runtime errors.",
  );
} finally {
  await browser.close();
}
