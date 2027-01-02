import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
const server = await preview({ preview: { host: "127.0.0.1", port: 4326 } });
const browser = await chromium.launch({ channel: process.env.SIAM_CHROME || "chrome" });
try {
  for (const width of [360, 1280]) {
    const p = await browser.newPage({ viewport: { width, height: 850 }, reducedMotion: "reduce" });
    const errors = [];
    p.on("pageerror", (e) => {
      console.error(e.message);
      errors.push(e.message);
    });
    p.setDefaultTimeout(12000);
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
              activityPlacement: "side",
              notchSize: "mini",
              notchContent: "live",
              homeWidgets: [],
              theme: "forest",
              wallpaper: "aurora",
            },
          }),
        );
    });
    await p.goto(origin + "/index.html?siam-android=1");
    const click = (name) => p.getByRole("button", { name, exact: true }).first().click();
    await click("Resumen");
    await click("Órbita");
    await p.getByLabel("Tarjeta", { exact: true }).selectOption("charge");
    await p.getByLabel("Acabado", { exact: true }).selectOption("ink");
    await click("Mover antes");
    await click("Listo");
    await p.locator(".orb-mood button").last().click();
    await click("Iniciar enfoque");
    await click("Pausar enfoque");
    await p.reload();
    const panel = p.locator(".home-pulse");
    await panel.waitFor();
    await p.locator(".orb-mood [aria-pressed=true]").waitFor();
    assert.equal(await panel.locator(":scope > *").count(), 7);
    assert.equal(await p.locator(".orb-charge-card").evaluate((el) => el.style.order), "4");
    assert.equal(
      await p
        .locator(".orb-charge-card")
        .evaluate((el) => el.style.getPropertyValue("--pulse-surface")),
      "#030303",
    );
    assert.ok(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
    await panel.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    if (process.env.SIAM_QA)
      await p.screenshot({ path: process.env.SIAM_QA + "/orbit-" + width + ".png" });
    const dot = p.locator(".activity-side .orbit-button");
    await dot.waitFor();
    const box = await dot.boundingBox();
    assert.ok(box.x + box.width > width - 24, "side button near right edge");
    assert.ok(await panel.locator(".orb-charge-card").evaluate((el) => el.clientWidth >= 130));
    await dot.click();
    await click("Abrir estante");
    const upload = p.locator(".local-shelf input[type=file]");
    await upload.setInputFiles([
      { name: "ideas.txt", mimeType: "text/plain", buffer: Buffer.from("notas") },
    ]);
    await click("Quitar ideas.txt");
    await p.getByLabel("Contraer isla", { exact: true }).first().click();
    await p.keyboard.press("Control+Shift+y");
    await p.locator(".studio-catalog").waitFor();
    assert.deepEqual(errors, []);
    console.log("PASS", width);
    await p.close();
  }
} finally {
  await browser.close();
  await server.close();
}
