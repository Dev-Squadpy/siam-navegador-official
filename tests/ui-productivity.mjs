import { selectSettings } from "./settings-navigation.mjs";
import AxeBuilder from "@axe-core/playwright";
import { chromium, expect } from "@playwright/test";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  headless: true,
});
const context = await browser.newContext({
  viewport: { width: 1280, height: 900 },
  reducedMotion: "reduce",
});
const page = await context.newPage();
page.setDefaultTimeout(10000);
await context.addInitScript(() => {
  if (window.top !== window) return;
  if (!localStorage.getItem("bruma-preferences")) {
    localStorage.setItem(
      "bruma-preferences",
      JSON.stringify({
        settings: {
          tabLayout: "vertical",
          homeWidgets: ["agenda", "tasks", "notes", "recents", "tools"],
        },
      }),
    );
  }
});
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
try {
  await page.goto(process.env.BRUMA_TEST_URL || "http://127.0.0.1:5173");
  await expect(page.getByRole("heading", { name: "siam", exact: true })).toBeVisible();
  await expect(page.locator(".app")).toHaveClass(/layout-horizontal/);
  await page.getByRole("button", { name: "Personal · Cambiar espacio", exact: true }).click();
  await page.getByRole("button", { name: "Gestionar espacios", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Espacios", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Ir a GitHub", exact: true }).click();
  await expect(page.getByRole("link", { name: "Abrir en el navegador actual" })).toHaveAttribute(
    "href",
    "https://github.com/",
  );
  // Saving a bookmark must not submit an unfinished address.
  await page.getByLabel("Dirección web", { exact: true }).fill("https://example.org/unfinished");
  await page.getByRole("button", { name: "Guardar marcador", exact: true }).click();
  await expect(page.getByRole("link", { name: "Abrir en el navegador actual" })).toHaveAttribute(
    "href",
    "https://github.com/",
  );
  await page.getByRole("button", { name: "Quitar marcador", exact: true }).click();
  await page.getByRole("button", { name: "Volver a inicio", exact: true }).click();
  await expect(page.locator(".original-site-mark")).toHaveCount(9);
  await expect(page.getByRole("region", { name: "Tu escritorio" })).toBeVisible();
  await page.getByRole("button", { name: "Ver todas", exact: true }).click();
  await page.getByLabel("Nueva tarea", { exact: true }).fill("Preparar demo");
  await page.getByRole("button", { name: "Añadir tarea", exact: true }).click();
  await page.getByRole("button", { name: "Cerrar panel", exact: true }).click();
  await page.getByRole("checkbox", { name: "Completar Preparar demo", exact: true }).check();
  await page.getByRole("button", { name: "Crear nota", exact: true }).click();
  await page.getByLabel("Título de nota", { exact: true }).fill("Idea conectada");
  await page
    .getByLabel("Contenido de nota", { exact: true })
    .fill("Esta nota viene de la herramienta real");
  await page.getByRole("button", { name: "Guardar nota", exact: true }).click();
  await page.getByRole("button", { name: "Cerrar panel", exact: true }).click();
  await expect(page.locator(".dashboard-note")).toContainText("Idea conectada");
  await page.getByRole("button", { name: "Nueva colección", exact: true }).click();
  await page.getByLabel("Nombre de la colección", { exact: true }).fill("Diseño");
  await page.getByRole("button", { name: "Guardar colección", exact: true }).click();
  await page.getByRole("button", { name: "Añadir enlace a Diseño", exact: true }).click();
  await page.getByLabel("Nombre", { exact: true }).fill("Guía del proyecto");
  await page.getByLabel("Dirección", { exact: true }).fill("https://example.org/guide");
  await page.getByRole("button", { name: "Guardar marcador", exact: true }).last().click();
  await page.reload();
  await expect(
    page.getByRole("checkbox", { name: "Completar Preparar demo", exact: true }),
  ).toBeChecked();
  await expect(page.locator(".dashboard-note")).toContainText("Idea conectada");
  await page
    .locator(".collection-links")
    .getByRole("button", { name: "Guía del proyecto", exact: true })
    .click();
  await expect(page.getByRole("link", { name: "Abrir en el navegador actual" })).toHaveAttribute(
    "href",
    "https://example.org/guide",
  );
  await page.getByRole("button", { name: "Volver a inicio", exact: true }).click();
  await page.getByRole("button", { name: "Descargar y convertir", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Descargas y conversión", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Cerrar panel", exact: true }).click();
  await expect(page.getByRole("button", { name: "Contraseñas", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Más herramientas", exact: true }).click();
  for (const name of [
    "Pestañas y sesiones",
    "Contraseñas",
    "Extensiones locales",
    "Compartir con permiso",
    "Empresa y agentes",
    "Cuentas y perfiles",
    "Herramientas",
    "Notas",
    "Calendario",
    "Fuentes",
    "Correo",
    "Paneles web",
    "Rutinas",
    "Transferencia cifrada",
  ]) {
    await page.getByRole("button", { name, exact: true }).click();
    const violations = (
      await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze()
    ).violations;
    expect(
      violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) })),
      name,
    ).toEqual([]);
    await page.getByRole("button", { name: "Cerrar panel", exact: true }).click();
  }
  await page.getByRole("button", { name: "Calendario", exact: true }).click();
  await page.getByRole("button", { name: "Nuevo evento", exact: true }).click();
  await page.getByLabel("Título del evento", { exact: true }).fill("Evento local");
  await page.getByLabel("Inicio del evento", { exact: true }).fill("");
  await page.getByRole("button", { name: "Añadir evento", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Completa las fechas");
  await page.getByRole("button", { name: "Cancelar edición" }).click();
  await page.getByRole("button", { name: "Cerrar panel", exact: true }).click();
  await page.getByRole("button", { name: "Pestañas y sesiones", exact: true }).click();
  await page.getByLabel("Grupo de la pestaña actual", { exact: true }).fill("Trabajo personal");
  await page.getByLabel("Grupo de la pestaña actual", { exact: true }).press("Tab");
  await page.getByLabel("Organización de pestañas", { exact: true }).selectOption("tree");
  await page.getByRole("button", { name: "Cerrar panel", exact: true }).click();
  await expect(page.getByRole("tree", { name: "Árbol de pestañas" })).toBeVisible();
  const group = page.locator(".tab-stack").filter({ hasText: "Trabajo personal" });
  await group.click();
  await expect(group).toHaveAttribute("aria-expanded", "false");
  await expect(page.locator(".tab")).toHaveCount(0);
  await group.click();
  await expect(page.locator(".tab")).toHaveCount(1);
  expect(
    (
      await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze()
    ).violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) })),
  ).toEqual([]);
  await page.screenshot({ path: "artifacts/siam-0.12-tree.png", fullPage: true });
  await page.getByRole("button", { name: "Personalizar", exact: true }).click();
  await page.getByRole("button", { name: "Todos los ajustes", exact: true }).click();
  await selectSettings(page, "Apariencia");
  await page.getByRole("button", { name: "Anochecer", exact: true }).click();
  await page.keyboard.press("Escape");
  await expect(page.locator(".shortcut-icon:has(.original-site-mark)").first()).toBeVisible();
  expect(
    await page
      .locator('.shortcut-icon img[src$="/github.svg"]')
      .evaluate((e) => getComputedStyle(e).filter),
  ).toBe("invert(1)");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    .toBe(true);
  await page.getByRole("button", { name: "Ver 1 pestaña", exact: true }).click();
  await expect(page.locator(".mobile-tabs-overview")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".mobile-tabs-overview")).toBeHidden();
  await page.getByRole("button", { name: "Opciones del navegador", exact: true }).click();
  await page.getByRole("button", { name: "Herramientas", exact: true }).click();
  await page.getByRole("button", { name: "Notas", exact: true }).click();
  await expect(page.getByLabel("Contenido de nota", { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
  console.log(
    "PASS: original site marks, home dashboard, all utility and control sections plus tree tabs pass accessibility, calendar validation and mobile layout without runtime errors.",
  );
} finally {
  await browser.close();
}
