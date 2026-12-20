import { wav } from "../src/island/print.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const log = console.log;
await (async () => {
  let server = await (await import("vite")).preview({ preview: { host: "127.0.0.1", port: 4197 } });
  let b = await chromium.launch({ channel: process.env.SIAM_CHROME || "chrome" });
  try {
    let p = await b.newPage({ reducedMotion: "reduce", viewport: { width: 1200, height: 780 } });
    p.setDefaultTimeout(9000);
    p.on("response", (r) => {
      if (r.status() > 399) log(r.url());
    });
    p.on("pageerror", (e) => log(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") log(m.text().slice(0, 150));
    });
    await p.addInitScript(() =>
      localStorage.setItem(
        "bruma-preferences",
        JSON.stringify({ settings: { setupComplete: true, notchShape: "edge" } }),
      ),
    );
    const assets = [];
    p.on("request", (r) => assets.push(r.url()));
    await p.goto(server.resolvedUrls.local[0]);
    let click = (name) => p.getByRole("button", { name, exact: true }).first().click();
    await p.locator(".activity-summary").first().click();
    await p.waitForTimeout(450);
    await click("Reconocer");
    const samples = Float32Array.from(
      { length: 68000 },
      (_, i) =>
        Math.sin(i * (0.2 + Math.sin(Math.floor(i / 800)) * 0.13)) * 0.3 +
        Math.sin(i * (0.8 + Math.cos(Math.floor(i / 900)) * 0.14)) * 0.4 +
        Math.sin(i * 1.33) * 0.2 +
        Math.sin(i * 1.9) * 0.1,
    );
    async function upload(name, data) {
      await p.locator(".si-deck input[type=file]").setInputFiles({
        name,
        mimeType: "audio/wav",
        buffer: Buffer.from(await wav(data).arrayBuffer()),
      });
    }
    await click("Añadir");
    await upload("Test - Primer tema.wav", samples);
    await p.getByText(/Huella guardada/).waitFor();
    await click("Reconocer archivo");
    await upload("muestra.wav", samples.slice(8127));
    await p.getByText("Primer tema", { exact: true }).waitFor();
    await click("Vista anterior");
    await click("Vista anterior");
    await p.waitForTimeout(350);
    await p.locator(".activity-island").first().screenshot({ path: "artifacts/home.png" });
    assert.ok(!assets.some((url) => url.includes("traineddata") || url.includes("wasm.js")));
    await click("Convertir");
    assert.equal(await p.getByLabel("Magnitud").inputValue(), "Longitud");
    await p.getByText("Convertir archivos").waitFor();
    await p.getByLabel("Operación", { exact: true }).fill("2+3*4");
    await p.getByLabel("Magnitud").selectOption("Longitud");
    assert.equal(await p.locator(".si-deck output").innerText(), "0.014 km");
    await p.waitForTimeout(450);
    await p.locator(".activity-island").first().screenshot({ path: "artifacts/calc.png" });
    await click("Ir a Portapapeles");
    await p.setViewportSize({ width: 360, height: 720 });
    await p.waitForTimeout(450);
    await p.locator(".activity-island").first().screenshot({ path: "artifacts/clip.png" });
    let img = await p.evaluate(() => {
      let c = document.createElement("canvas");
      c.width = 480;
      c.height = 130;
      let ctx = c.getContext("2d");
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, 480, 130);
      ctx.fillStyle = "black";
      ctx.font = "60px Arial";
      ctx.fillText("HOLA SIAM", 36, 84);
      return c.toDataURL().split(",")[1];
    });
    await p.locator(".si-deck input[type=file]").setInputFiles({
      name: "test.png",
      mimeType: "image/png",
      buffer: Buffer.from(img, "base64"),
    });
    await p.waitForFunction(
      () => document.querySelector(".si-deck textarea")?.value.includes("SIAM"),
      null,
      { timeout: 25000 },
    );
    let close = p.getByRole("button", { name: "Contraer isla", exact: true }).first();
    log(await close.boundingBox());
    await close.click();
    await p.waitForTimeout(350);
    assert.equal(await p.locator(".activity-slot").first().getAttribute("data-expanded"), "false");
  } finally {
    await b.close();
    server.httpServer.close();
  }
})();
