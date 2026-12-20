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
    await p.locator(".activity-island").first().screenshot({ path: "artifacts/home.png" });
    assert.ok(!assets.some((url) => url.includes("traineddata") || url.includes("wasm.js")));
    if (!process.env.SIAM_TEST_AUDIO) throw Error("Indica un WAV en inglés con SIAM_TEST_AUDIO");
    await click("Voz");
    await p.locator(".activity-island").first().screenshot({ path: "artifacts/voice.png" });
    await p.getByLabel("Idioma del audio").selectOption("english");
    await p.locator(".voice-note input[type=file]").setInputFiles(process.env.SIAM_TEST_AUDIO);
    await p.waitForFunction(
      () =>
        document.querySelector(".voice-note textarea") ||
        /no disponible|No se pudo/.test(document.querySelector(".voice-note small")?.innerText),
      null,
      { timeout: 100000 },
    );
    log(await p.locator(".voice-note").innerText());
    assert.ok((await p.locator(".voice-note textarea").inputValue()).trim().length > 0);
    await click("Guardar nota");
    await p.getByText("Guardado en Notas", { exact: true }).waitFor();
  } finally {
    await b.close();
    server.httpServer.close();
  }
})();
