import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
import { WIDGETS } from "../core/appearance.mjs";
const server = await preview({ preview: { host: "127.0.0.1", port: 4298 } });
const b = await chromium.launch({ channel: process.env.SIAM_CHROME || "chrome" });
try {
  for (const width of [360, 1280]) {
    const p = await b.newPage({
      viewport: { width, height: 800 },
      reducedMotion: "reduce",
      hasTouch: width < 600,
    });
    p.setDefaultTimeout(40000);
    const errors = [];
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    const origin = "https://appassets.androidplatform.net";
    await p.route(origin + "/**", async (r) => {
      const u = new URL(r.request().url());
      const result = await r.fetch({ url: new URL(u.pathname, server.resolvedUrls.local[0]).href });
      await r.fulfill({ response: result });
    });
    await p.addInitScript((ids) => {
      if (!localStorage.getItem("bruma-preferences"))
        localStorage.setItem(
          "bruma-preferences",
          JSON.stringify({ settings: { setupComplete: true, homeWidgets: ids } }),
        );
      window.addEventListener("load", () => {
        const c = new MessageChannel();
        c.port1.onmessage = (e) => {
          const { request, kind } = JSON.parse(e.data);
          const value =
            kind === "studio-stats"
              ? { cpu: 3, ram: 92, tabs: [], gpu: "GPU" }
              : kind === "studio-ai"
                ? { text: '["world","ram"]' }
                : null;
          c.port1.postMessage(JSON.stringify({ type: "studio", request, value }));
        };
        window.postMessage("siam-native-port", location.origin, [c.port2]);
      });
    }, Object.keys(WIDGETS));
    await p.goto(origin + "/index.html?siam-android=1");
    await p.locator('.si-studio [data-key="cpu"]').scrollIntoViewIfNeeded();
    await p.getByText("3.0 %", { exact: true }).first().waitFor();
    const click = (name) => p.getByRole("button", { name, exact: true }).click();
    await click("Widgets de inicio");
    await p.locator(".studio-catalog button").filter({ hasText: "Esta semana" }).click();
    await p.locator(".home-pulse .pulse-week").waitFor({ state: "attached" });
    await p.reload();
    await p.locator(".pulse-dates [aria-current]").waitFor();
    assert.equal(await p.locator(".pulse-dates b").count(), 7);
    await click("Resumen");
    await p.locator(".pulse-editor").getByText("Mi día", { exact: true }).click();
    await p.locator(".pulse-editor").getByText("Listo").click();
    await p.getByLabel("Nueva tarea de inicio").fill("Revisar el tablero");
    await p.getByLabel("Guardar tarea de inicio").click();
    await p.locator(".pulse-list label").filter({ hasText: "Revisar el tablero" }).click();
    await p.getByText("Pendientes · 0", { exact: true }).waitFor();
    await click("Studio");
    await p.locator(".uni-gallery article button").first().click();
    await p.getByLabel("Nombre del tablero").fill("Mis pruebas");
    await click("Guardar");
    await click("Agent Lab");
    await click("Activar modelo");
    await click("Creator");
    await p.getByLabel("Instrucción de Creator").fill("Mi reloj");
    await click("Proponer con Ollama");
    await click("Agent Lab");
    await click("Revisar en Creator");
    assert.equal(await p.locator(".uni-sample button").count(), 2);
    assert.ok(await p.locator("dialog.uni").evaluate((d) => d.scrollWidth <= d.clientWidth + 2));
    await click("Aplicar al inicio");
    await p.waitForFunction(() => document.querySelectorAll(".si-studio article").length === 2);
    await p.reload();
    await click("Studio");
    await p.getByText("Mis pruebas", { exact: true }).waitFor();

    await p.getByLabel("Cerrar Studio").click();
    await p.evaluate(() =>
      window.dispatchEvent(new CustomEvent("siam-floating", { detail: true })),
    );
    const select = p.getByLabel("Widget", { exact: true });
    for (const id of Object.keys(WIDGETS)) {
      await select.selectOption(id);
      await p
        .locator(id === "tools" ? ".pocket main .dashboard-tools" : ".pocket main article")
        .first()
        .waitFor({ state: "visible", timeout: 6000 })
        .catch(() => {
          throw Error("Missing " + id);
        });
    }
    await click("Agentes");
    await p.getByLabel("Tarea del agente").selectOption("Autónomo");
    await p.getByLabel("Cerrar Studio").click();
    await p.evaluate(() =>
      window.dispatchEvent(new CustomEvent("siam-floating", { detail: false })),
    );
    await p.locator(".pocket").waitFor({ state: "detached" });
    assert.deepEqual(errors, []);
    console.log("OK", width, "Android bridge simulation, library, AI preview, persistence");
    await p.close();
  }
} finally {
  await b.close();
  await server.close();
}
