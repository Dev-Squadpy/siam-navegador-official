import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
import { modules } from "../core/widget-studio.mjs";
const server = await preview({ preview: { port: 4296, host: "127.0.0.1" } });
const b = await chromium.launch({ channel: process.env.SIAM_CHROME || "chrome" });
try {
  const p = await b.newPage({ reducedMotion: "reduce" });
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  p.setDefaultTimeout(12000);
  await p.addInitScript((ids) => {
    if (!localStorage.getItem("bruma-preferences"))
      localStorage.setItem(
        "bruma-preferences",
        JSON.stringify({ settings: { setupComplete: true, homeWidgets: ids } }),
      );
  }, Object.keys(modules));
  await p.goto(server.resolvedUrls.local[0]);
  await p.locator(".si-studio").waitFor();
  assert.equal(await p.locator(".si-studio article").count(), Object.keys(modules).length);
  await p.locator("[data-key=regex]").scrollIntoViewIfNeeded();
  await p.getByLabel("Patrón", { exact: true }).fill("abc");
  await p.getByLabel("Texto de prueba", { exact: true }).fill("abc 123 abc");
  await p.locator('[data-key="regex"] button').filter({ hasText: "Probar" }).click();
  await p.getByText("abc · abc", { exact: true }).waitFor();
  await p.locator("[data-key=calc]").scrollIntoViewIfNeeded();
  await p.locator('[aria-label="Expresión"]').fill("6*7");
  assert.equal(
    await p
      .locator("[data-key=calc] output")
      .textContent()
      .then((s) => s.trim()),
    "42",
  );
  await p.locator("[data-key=qr]").scrollIntoViewIfNeeded();
  await p.locator('[aria-label="Contenido QR"]').fill("Siam");
  await p.locator("[data-key=qr] .studio-body svg").waitFor();
  await p.getByLabel("Bajar Relojes del mundo", { exact: true }).click();
  await p.waitForFunction(
    () => document.querySelector(".si-studio article")?.dataset.key === "countdown",
  );
  for (const width of [1280, 360]) {
    await p.setViewportSize({ width, height: 800 });
    await p.waitForTimeout(300);
    const dims = await p.locator(".si-studio").evaluate((el) => {
      let r = el.getBoundingClientRect();
      return [r.x, r.width, r.right, el.scrollWidth];
    });
    console.log(width, dims);
    if (process.env.SIAM_STUDIO_SHOTS)
      await p
        .locator(".si-studio article")
        .first()
        .screenshot({ path: "../studio-" + width + ".png" });
    assert.ok(dims[2] <= width + 1 && dims[3] <= dims[1] + 1);
  }
  await p.getByRole("button", { name: "Personalizar", exact: true }).last().click();
  await p.getByRole("button", { name: "Widgets", exact: true }).first().click();
  await p.getByLabel("Buscar widgets").fill("calculadora");
  const calc = p.locator(".studio-catalog > button").filter({ hasText: "Calculadora" });
  await calc.click();
  await p.locator(".si-studio [data-key=calc]").waitFor({ state: "detached" });
  await p.getByLabel("Buscar widgets").clear();
  await p.getByRole("button", { name: "Developer", exact: true }).click();
  await p.getByRole("button", { name: "Aplicar colección", exact: true }).click();
  await p.waitForFunction(
    () =>
      document.querySelector(".si-studio")?.dataset.pack === "Developer" &&
      document.querySelectorAll(".si-studio article").length === 7,
  );
  if (process.env.SIAM_STUDIO_SHOTS) await p.screenshot({ path: "../studio-catalog.png" });
  assert.deepEqual(errors, []);
} finally {
  await b.close();
  await server.close();
}
