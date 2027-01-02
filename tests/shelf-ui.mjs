import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
const server = await preview({ preview: { host: "127.0.0.1", port: 4327 } });
const browser = await chromium.launch({ channel: process.env.SIAM_CHROME || "chrome" });
try {
  for (const width of [1280, 360]) {
    const p = await browser.newPage({ viewport: { width, height: 850 }, reducedMotion: "reduce" });
    p.on("pageerror", (e) => console.error(e.message));
    p.setDefaultTimeout(5500);
    const origin = "https://appassets.androidplatform.net";
    await p.route(origin + "/**", async (r) =>
      r.fulfill({
        response: await r.fetch({
          url: new URL(new URL(r.request().url()).pathname, server.resolvedUrls.local[0]).href,
        }),
      }),
    );
    await p.addInitScript(() => {
      if (!localStorage.getItem("bruma-preferences"))
        localStorage.setItem(
          "bruma-preferences",
          JSON.stringify({
            settings: {
              setupComplete: true,
              activityPlacement: "top",
              notchContent: "live",
              theme: "dusk",
              wallpaper: "aurora",
            },
          }),
        );
    });
    await p.goto(origin + "/index.html?siam-android=1");
    const click = (n) => p.getByRole("button", { name: n, exact: true }).first().click();
    const shot = async (n) => {
      if (process.env.SIAM_QA) {
        await p.waitForTimeout(320);
        await p.screenshot({ path: process.env.SIAM_QA + "/" + n + width + ".png" });
      }
    };
    try {
      await p.locator(".activity-summary").first().click();
      await p.locator(".mt-board").waitFor();
      await shot("island");
      await click("Iniciar sesión de enfoque");
      await click("Pausar sesión");
      await click("Editar isla");
      await p.locator(".mt-editor").waitFor();
      await shot("config");
      assert.equal(await p.locator("[data-preview] .mt-mini").count(), 80);
      await click("Dos filas");
      await p.getByLabel("Buscar widgets").fill("tareas");
      await p.locator('[data-preview="tasks"]').click();
      await click("Editar Tareas");
      await click("Mover a la izquierda");
      await p.getByLabel("Buscar widgets").fill("");
      await p.locator('[data-preview="calc"]').scrollIntoViewIfNeeded();
      await shot("catalog");
      await p.reload();
      await p.locator(".activity-summary").first().click();
      await p.locator('[data-module="tasks"]').waitFor();
      assert.deepEqual(
        await p.locator(".mt-panel").evaluateAll((els) => els.map((e) => e.dataset.module)),
        ["audio", "agenda", "tasks", "focus"],
      );
      await shot("rows");
      console.log("OK", width);
      await p.close();
    } catch (e) {
      await shot("error");
      throw e;
    }
  }
} finally {
  await browser.close();
  await server.close();
}
