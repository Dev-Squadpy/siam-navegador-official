import { selectSettings } from "./settings-navigation.mjs";
import { chromium, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { spawn } from "node:child_process";
import http from "node:http";
import { NAVIGATION_LAYOUTS } from "../core/navigation-layouts.mjs";
const port = 5196,
  origin = `http://127.0.0.1:${port}`;
const vite = spawn(
  process.execPath,
  ["node_modules/vite/bin/vite.js", "--host", "127.0.0.1", "--port", String(port), "--strictPort"],
  { stdio: "inherit", env: process.env },
);
const model = http.createServer(async (req, res) => {
  let raw = "";
  for await (const c of req) raw += c;
  res.setHeader("Content-Type", "application/json");
  res.end(
    JSON.stringify(
      req.url === "/api/tags"
        ? { models: [{ name: "fixture-local" }] }
        : { message: { content: "Respuesta controlada del motor local" } },
    ),
  );
});
await new Promise((r) => model.listen(0, "127.0.0.1", r));
let browser;
try {
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(origin)).ok) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 100));
  }
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || chromium.executablePath(),
    chromiumSandbox: true,
  });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(origin);
  await expect(page.getByRole("heading", { name: "siam", exact: true })).toBeVisible({
    timeout: 20000,
  });
  await expect(page.locator(".workspace-card")).toHaveCount(0);
  await expect(page.locator(".home-widget-controls")).toHaveCount(0);
  await expect(page.locator(".home")).toHaveClass(/wallpaper-none/);
  await expect(page.locator(".dashboard-tagline")).toHaveCount(0);
  await page.getByRole("button", { name: "Opciones de GitHub", exact: true }).click();
  await page.getByRole("button", { name: "Quitar del inicio", exact: true }).click();
  await expect(page.locator('.shortcuts button[aria-label="GitHub github.com"]')).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading", { name: "siam", exact: true })).toBeVisible();
  await expect(page.locator('.shortcuts button[aria-label="GitHub github.com"]')).toHaveCount(0);
  await page.getByRole("button", { name: "Personalizar", exact: true }).click();
  await page.getByRole("button", { name: "Accesos rápidos", exact: true }).click();
  await page.getByRole("button", { name: "Administrar marcadores", exact: true }).click();
  await page.getByRole("button", { name: "Restaurar accesos incluidos", exact: true }).click();
  await page.getByLabel("Cerrar panel").click();
  await expect(page.locator('.shortcuts button[aria-label="GitHub github.com"]')).toHaveCount(1);
  await page.getByRole("button", { name: "Opciones del navegador", exact: true }).click();
  await page.getByRole("button", { name: "Personalizar inicio", exact: true }).click();
  await page.getByRole("button", { name: "Todos los ajustes", exact: true }).click();
  await selectSettings(page, "Inicio y personalización");
  await expect(
    page.getByRole("heading", { name: "Inicio y personalización", exact: true, level: 2 }),
  ).toBeVisible();
  await expect(page.locator(".preferences-section")).toHaveCount(1);
  await page.getByLabel("Cerrar panel").click();
  expect(
    await page
      .locator(".home .shortcut-icon")
      .first()
      .evaluate((e) => getComputedStyle(e).borderRadius),
  ).toBe("50%");
  await page.getByRole("button", { name: "Personalizar", exact: true }).click();
  await page.getByRole("button", { name: "Todos los ajustes", exact: true }).click();
  await selectSettings(page, "Inicio y personalización");
  await selectSettings(page, "Barras y distribución");
  await expect(page.locator(".preferences-section")).toHaveCount(1);
  for (const layout of NAVIGATION_LAYOUTS) {
    await page
      .locator(".navigation-layout-gallery")
      .getByText(layout.name, { exact: true })
      .click();
    await expect(page.locator(".app")).toHaveAttribute(
      "data-presentation",
      layout.settings.toolbarPresentation,
    );
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  }
  await page
    .locator(".navigation-layout-gallery")
    .getByText("Arriba · clásico", { exact: true })
    .click();
  await page.getByRole("button", { name: "Cerrar panel", exact: true }).focus();
  await page.keyboard.press("Shift+Tab");
  expect(
    await page.evaluate(
      () =>
        document.activeElement.checkVisibility() &&
        !!document.activeElement.closest('[role="dialog"]'),
    ),
  ).toBe(true);
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Cerrar panel", exact: true })).toBeFocused();
  await page.getByRole("button", { name: "Cerrar panel", exact: true }).click();
  await page.getByRole("button", { name: "Opciones del navegador", exact: true }).click();
  expect(await page.locator(".menu-groups").evaluate((e) => e.scrollTop)).toBe(0);
  await page.getByRole("searchbox", { name: "Buscar en el menú" }).fill("molly");
  await expect(page.locator(".menu-group button")).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Molly", exact: true })).toBeVisible();
  await page.getByRole("searchbox", { name: "Buscar en el menú" }).fill("sin coincidencias");
  await expect(page.getByRole("status")).toContainText("No hay acciones");
  await page.getByRole("searchbox", { name: "Buscar en el menú" }).fill("");
  await page.getByRole("button", { name: "Privacidad", exact: true }).click();
  await expect(page.locator(".menu-group")).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Red y Tor", exact: true })).toBeVisible();
  const menuAudit = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(
    menuAudit.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) })),
  ).toEqual([]);
  await page.getByLabel("Cerrar panel").focus();
  await page.keyboard.press("Shift+Tab");
  expect(await page.evaluate(() => !!document.activeElement.closest('[role="dialog"]'))).toBe(true);
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: "Opciones del navegador", exact: true }),
  ).toBeFocused();
  await page.getByRole("button", { name: "Personalizar", exact: true }).click();
  await page.getByRole("button", { name: "Todos los ajustes", exact: true }).click();
  await selectSettings(page, "Inicio y personalización");
  await page.getByLabel("Estilo de superficie", { exact: true }).selectOption("image");
  await page.getByLabel("Imagen o GIF de Página", { exact: true }).setInputFiles({
    name: "fondo.gif",
    mimeType: "image/gif",
    buffer: Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", "base64"),
  });
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(localStorage.getItem("bruma-preferences")).settings.surfaceStyles.page.image,
      ),
    )
    .toMatch(/^data:image\/gif/);
  await page
    .getByRole("button", { name: "Usar este fondo en todo el navegador", exact: true })
    .click();
  for (const zone of ["page", "sidebar", "chrome", "menu"])
    await expect(page.locator(".app")).toHaveAttribute(`data-surface-${zone}`, "inherit");
  await page.getByLabel("Personalizar superficie", { exact: true }).selectOption("sidebar");
  await page.getByLabel("Estilo de superficie", { exact: true }).selectOption("gradient");
  await page.getByRole("slider", { name: "Desenfoque de superficie", exact: true }).focus();
  await page.keyboard.press("End");
  await page.getByRole("button", { name: "Cerrar panel", exact: true }).click();
  await page.reload();
  await expect(page.locator(".app")).toHaveAttribute("data-surface-global", "image");
  await expect(page.locator(".app")).toHaveAttribute("data-surface-sidebar", "gradient");
  await expect(page.locator(".app")).toHaveAttribute("data-surface-page", "inherit");
  expect(
    await page
      .locator(".surface-layer-sidebar")
      .evaluate((e) => getComputedStyle(e, "::before").filter),
  ).toBe("blur(32px)");
  expect(
    await page
      .getByRole("heading", { name: "siam", exact: true })
      .evaluate((e) => getComputedStyle(e).filter),
  ).toBe("none");
  await page.getByRole("button", { name: "Personalizar", exact: true }).click();
  await page.getByRole("button", { name: "Todos los ajustes", exact: true }).click();
  await selectSettings(page, "Inicio y personalización");
  await page.getByRole("button", { name: "Quitar todos los fondos", exact: true }).click();
  await expect(page.locator(".surface-layer")).toHaveCount(0);
  await page.getByRole("button", { name: "Cerrar panel", exact: true }).click();
  expect(
    await page.locator(".shortcuts-section").evaluate((e) => getComputedStyle(e).borderTopWidth),
  ).toBe("1px");
  await expect(page.locator(".app")).toHaveAttribute("data-home-surface", "plain");
  await page.getByRole("button", { name: "Personalizar", exact: true }).click();
  await page.getByRole("button", { name: "Todos los ajustes", exact: true }).click();
  await selectSettings(page, "Inicio y personalización");
  await page.getByRole("checkbox", { name: "Mostrar Notas", exact: true }).check();
  await page.getByRole("slider", { name: "Ancho de columna", exact: true }).focus();
  await page.keyboard.press("End");
  await page.getByLabel("Modo de columna", { exact: true }).selectOption("rail");
  await page.getByRole("button", { name: "Cerrar panel", exact: true }).click();
  await expect
    .poll(async () => Math.round((await page.locator(".workspace-sidebar").boundingBox()).width))
    .toBe(62);
  await page.getByRole("button", { name: "Expandir columna", exact: true }).click();
  await expect
    .poll(async () => Math.round((await page.locator(".workspace-sidebar").boundingBox()).width))
    .toBe(420);
  await expect(page.locator(".workspace-card")).toHaveCount(1);
  await page.getByRole("button", { name: "Personalizar", exact: true }).click();
  await page.getByRole("button", { name: "Todos los ajustes", exact: true }).click();
  await selectSettings(page, "Inicio y personalización");
  await page.getByLabel("Modo de columna", { exact: true }).selectOption("edge");
  await page.getByLabel("Personalizar superficie", { exact: true }).selectOption("page");
  await page.getByLabel("Estilo de superficie", { exact: true }).selectOption("animated");
  await page.getByRole("button", { name: "Cerrar panel", exact: true }).click();
  await expect(page.locator(".app")).toHaveAttribute("data-column", "edge");
  expect(await page.locator(".home").evaluate((e) => getComputedStyle(e).animationName)).toBe(
    "none",
  );
  await page.getByRole("button", { name: "Expandir columna", exact: true }).click();
  await page.getByRole("button", { name: "Personalizar", exact: true }).click();
  await page.getByRole("button", { name: "Todos los ajustes", exact: true }).click();
  await selectSettings(page, "Inicio y personalización");
  await page.getByLabel("Estilo de superficie", { exact: true }).selectOption("image");
  await page.getByLabel("Imagen o GIF de Página", { exact: true }).setInputFiles({
    name: "fondo.gif",
    mimeType: "image/gif",
    buffer: Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", "base64"),
  });
  await expect
    .poll(() =>
      page.evaluate(() =>
        JSON.parse(
          localStorage.getItem("bruma-preferences"),
        ).settings.surfaceStyles.page.image.startsWith("data:image/gif"),
      ),
    )
    .toBe(true);
  await page.getByLabel("Estilo de superficie", { exact: true }).selectOption("theme");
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
    .getByLabel("Audio Todos los eventos", { exact: true })
    .setInputFiles({ name: "efecto.wav", mimeType: "audio/wav", buffer: wav });
  await expect
    .poll(() =>
      page.evaluate(() => JSON.parse(localStorage.getItem("bruma-preferences")).settings.soundPack),
    )
    .toBe("soft");
  await page.getByRole("button", { name: "Cerrar panel", exact: true }).click();
  await page.reload();
  await expect(page.locator(".workspace-card")).toHaveCount(1);
  await page.getByRole("button", { name: "Personal · Cambiar espacio", exact: true }).click();
  await page.getByRole("button", { name: "Gestionar espacios", exact: true }).click();
  await page.getByLabel("Nombre del espacio").fill("Trabajo");
  await page.getByLabel("Tema inicial").selectOption("dusk");
  await page.getByRole("button", { name: "Crear espacio", exact: true }).click();
  await page.getByRole("button", { name: "Abrir Trabajo", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Trabajo · Cambiar espacio", exact: true }),
  ).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dusk");
  await expect(page.locator(".workspace-card")).toHaveCount(0);
  await page.getByRole("button", { name: "Trabajo · Cambiar espacio", exact: true }).click();
  await page.getByRole("button", { name: "Personal", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Personal · Cambiar espacio", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".workspace-card")).toHaveCount(1);
  await page.getByRole("button", { name: "Personal · Cambiar espacio", exact: true }).click();
  await page.getByRole("button", { name: "Gestionar espacios", exact: true }).click();
  await page.getByLabel("Nombre del espacio").fill("Copia");
  await page
    .getByRole("checkbox", { name: "Usar la misma apariencia en la nueva ventana", exact: true })
    .check();
  await expect(page.getByLabel("Tema inicial")).toBeDisabled();
  await page.getByRole("button", { name: "Crear espacio", exact: true }).click();
  await page.getByRole("button", { name: "Abrir Copia", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "paper");
  await expect(page.locator(".workspace-card")).toHaveCount(1);
  await page.getByRole("button", { name: "Copia · Cambiar espacio", exact: true }).click();
  await page.getByRole("button", { name: "Personal", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Personal · Cambiar espacio", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Opciones del navegador", exact: true }).click();
  await page.getByRole("button", { name: "Tu espacio", exact: true }).click();
  await page.getByRole("button", { name: "Importar datos de navegadores", exact: true }).click();
  await page.getByLabel("Exportaciones de navegadores", { exact: true }).setInputFiles({
    name: "marcadores.html",
    mimeType: "text/html",
    buffer: Buffer.from(
      '<DL><DT><A HREF="https://example.org/uno">Uno importado</A><DT><A HREF="https://example.org/dos">Dos omitido</A><DT><A HREF="javascript:alert(1)">No válido</A></DL>',
    ),
  });
  await expect(page.locator(".import-row")).toHaveCount(2);
  await page
    .locator(".import-row")
    .filter({ hasText: "Dos omitido" })
    .getByRole("checkbox")
    .uncheck();
  await page.getByRole("button", { name: "Importar elementos seleccionados", exact: true }).click();
  await page.getByRole("button", { name: "Cerrar panel", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Uno importado example.org", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Opciones del navegador", exact: true }).click();
  await page.getByRole("button", { name: "Herramientas", exact: true }).click();
  await page.getByRole("button", { name: "Molly", exact: true }).click();
  await page.getByRole("button", { name: "Motores", exact: true }).click();
  await page.getByLabel("Tipo de motor", { exact: true }).selectOption("ollama");
  await page.getByLabel("Nombre del motor", { exact: true }).fill("Motor local de prueba");
  await page
    .getByLabel("URL base del motor", { exact: true })
    .fill(`http://127.0.0.1:${model.address().port}`);
  await page.getByLabel("Modelo de Molly", { exact: true }).fill("fixture-local");
  await page.getByRole("button", { name: "Guardar motor", exact: true }).click();
  await expect(page.getByText("Motor local de prueba", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Chat", exact: true }).click();
  await page.getByRole("checkbox", { name: "Activar Molly", exact: true }).check();
  await page
    .getByRole("checkbox", { name: "Guardar conversación en la memoria local", exact: true })
    .check();
  await page.getByLabel("Mensaje a Molly", { exact: true }).fill("Hola");
  await page.getByRole("button", { name: "Enviar a Molly", exact: true }).click();
  await expect(page.getByRole("log", { name: "Conversación de Molly" })).toContainText(
    "Respuesta controlada del motor local",
  );
  await page.getByRole("button", { name: "Biblioteca", exact: true }).click();
  await page.getByLabel("Título del documento de Molly", { exact: true }).fill("Mi documento");
  await page
    .getByLabel("Contenido del documento de Molly", { exact: true })
    .fill("Referencia guardada localmente");
  await page.getByRole("button", { name: "Guardar documento local", exact: true }).click();
  await expect(page.getByRole("checkbox", { name: "Mi documento", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Extraer datos", exact: true }).click();
  await page
    .getByLabel("HTML para Scrapling", { exact: true })
    .fill("<main><h1>Extracción real</h1><p>Texto de prueba</p></main>");
  await page.getByLabel("Selector de Scrapling", { exact: true }).fill("h1::text");
  await page.getByRole("button", { name: "Extraer con Scrapling", exact: true }).click();
  await expect(page.locator(".molly-extracted")).toContainText("Extracción real");
  for (const section of ["Chat", "Motores", "Biblioteca", "Extraer datos"]) {
    await page.getByRole("button", { name: section, exact: true }).click();
    const audit = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(
      audit.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) })),
    ).toEqual([]);
  }
  await page.getByRole("button", { name: "Cerrar panel", exact: true }).click();
  await page.getByRole("button", { name: "Opciones del navegador", exact: true }).click();
  await page.getByRole("button", { name: "Herramientas", exact: true }).click();
  await page.getByRole("button", { name: "Herramientas de página", exact: true }).click();
  await page.getByText("Utilidades locales · archivos y texto", { exact: true }).click();
  await page
    .getByLabel("Archivo para SHA-256", { exact: true })
    .setInputFiles({ name: "hola.txt", mimeType: "text/plain", buffer: Buffer.from("hello") });
  await expect(page.locator(".utility-output")).toContainText(
    "2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824",
  );
  await page.getByRole("button", { name: "Cerrar panel", exact: true }).click();
  await page.screenshot({ path: "artifacts/personalizable-desktop.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole("button", { name: "Opciones del navegador", exact: true }).click();
  await page.getByRole("button", { name: "Mostrar colecciones", exact: true }).click();
  await expect(page.locator(".workspace-sidebar")).toBeVisible();
  expect(
    await page
      .locator(".workspace-sidebar .sidebar-favorites")
      .evaluate((e) => getComputedStyle(e).display),
  ).toBe("grid");
  expect(
    await page
      .locator(".workspace-sidebar .sidebar-favorites")
      .evaluate((e) => getComputedStyle(e).gridTemplateColumns.split(" ").length),
  ).toBe(4);
  await page.screenshot({ path: "artifacts/personalizable-mobile.png" });
  await page.keyboard.press("Escape");
  await expect(page.locator(".workspace-sidebar")).toBeHidden();
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    await page.getByRole("button", { name: "Opciones del navegador", exact: true }).click();
    const rect = await page.locator(".menu-drawer").boundingBox();
    expect(rect.x).toBeGreaterThanOrEqual(0);
    expect(rect.x + rect.width).toBeLessThanOrEqual(width);
    expect(rect.y + rect.height).toBeLessThanOrEqual(844);
    await page.getByRole("searchbox", { name: "Buscar en el menú" }).fill("importar");
    await expect(
      page.getByRole("button", { name: "Importar datos de navegadores", exact: true }),
    ).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.keyboard.press("Escape");
  }
  const gamerContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await gamerContext.addInitScript(() =>
    localStorage.setItem("bruma-preferences", JSON.stringify({ settings: { edition: "gamer" } })),
  );
  const gamer = await gamerContext.newPage();
  await gamer.goto(origin);
  await expect(gamer.locator(".home")).toHaveClass(/wallpaper-none/);
  await expect(gamer.locator(".home-widget-controls")).toHaveCount(0);
  await expect(gamer.locator(".surface-layer")).toHaveCount(0);
  await gamerContext.close();
  await page.getByRole("button", { name: "Personalizar", exact: true }).click();
  await page.getByRole("button", { name: "Todos los ajustes", exact: true }).click();
  await selectSettings(page, "Inicio y personalización");
  await selectSettings(page, "Rendimiento");
  await expect(page.locator(".preferences-section")).toHaveCount(1);
  await page.getByRole("checkbox", { name: "Reducir efectos gráficos", exact: true }).check();
  await expect(page.locator(".app")).toHaveAttribute("data-effects", "reduced");
  await selectSettings(page, "Barras y distribución");
  await page
    .locator(".navigation-layout-gallery")
    .getByText("Dock inferior", { exact: true })
    .click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const preferencesAudit = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(
    preferencesAudit.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) })),
  ).toEqual([]);
  await page.getByRole("button", { name: "Cerrar panel", exact: true }).click();
  await expect(page.getByRole("navigation", { name: "Dock de navegación" })).toBeVisible();
  const dock = await page.getByRole("navigation", { name: "Dock de navegación" }).boundingBox();
  expect(dock.x).toBeGreaterThanOrEqual(0);
  expect(dock.x + dock.width).toBeLessThanOrEqual(320);
  expect(dock.y + dock.height).toBeLessThanOrEqual(844);
  await page.reload();
  await expect(page.locator(".app")).toHaveAttribute("data-presentation", "dock");
  await expect(page.locator(".app")).toHaveAttribute("data-effects", "reduced");
  expect(errors).toEqual([]);
  console.log(
    "PASS: optional widgets, shortcut cards, column modes/width, GIF and sounds, independent web profiles, selective import, real Molly API + SQLite, installed Scrapling, local hashes, accessibility and mobile; Chromium sandbox enabled.",
  );
} finally {
  await browser?.close();
  vite.kill();
  await new Promise((r) => model.close(r));
}
