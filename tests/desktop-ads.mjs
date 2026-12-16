import { readyProfile } from "./desktop-profile.mjs";
import { _electron as electron, expect } from "@playwright/test";
import http from "node:http";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
const profile = await mkdtemp(path.join(os.tmpdir(), "bruma-ads-"));
await readyProfile(profile);
let adHits = 0,
  normalHits = 0;
const server = http.createServer((req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.url === "/adserver.js") {
    adHits++;
    res.setHeader("Content-Type", "text/javascript");
    res.end("window.adExecuted=true");
  } else if (req.url === "/app.js") {
    normalHits++;
    res.setHeader("Content-Type", "text/javascript");
    res.end("window.articleReady=true");
  } else {
    res.setHeader("Content-Type", "text/html");
    res.end(
      `<title>Article</title><script>Array.from=()=>{throw Error("page-owned Array.from")};</script><ad-slot>Advertisement fixture</ad-slot><h1 id="article">Article content</h1><script src="/app.js"></script><script src="http://127.0.0.1:${server.address().port}/adserver.js"></script>`,
    );
  }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const origin = `http://bruma.localhost:${server.address().port}`;
let app;
try {
  app = await electron.launch({
    args: [
      ".",
      ...(process.platform === "linux" && !process.env.DISPLAY
        ? ["--ozone-platform=headless"]
        : []),
    ],
    env: { ...process.env, BRUMA_DATA_DIR: profile },
  });
  const page = await app.firstWindow();
  await page.waitForFunction(() => !!window.bruma);
  const command = (a, d) => page.evaluate(([a, d]) => window.bruma.invoke(a, d), [a, d]);
  const settled = async () => {
    await expect
      .poll(async () => {
        const s = await command("state");
        return s.tabs.find((t) => t.id === s.activeId).loading;
      })
      .toBe(false);
  };
  const display = () =>
    app.evaluate(({ webContents }) =>
      webContents
        .getAllWebContents()
        .find((w) => w.getURL().startsWith("http://bruma.localhost:"))
        .executeJavaScript(
          '(() => { const ad = document.querySelector("ad-slot"); return ad ? { ad:getComputedStyle(ad).display, article:document.querySelector("#article")?.textContent, ready:window.articleReady } : { ad:"missing", body:document.body?.innerText.slice(0,500) }; })()',
        ),
    );
  await command("navigate", origin);
  await settled();
  await expect.poll(async () => (await display()).ad).toBe("none");
  expect((await display()).article).toBe("Article content");
  expect((await display()).ready).toBe(true);
  expect(normalHits).toBeGreaterThan(0);
  expect(adHits).toBe(0);
  await command("tracker-exception", { origin, disabled: true });
  await settled();
  await expect.poll(async () => (await display()).ad).not.toBe("none");
  expect(adHits).toBeGreaterThan(0);
  await command("tracker-exception", { origin, disabled: false });
  await settled();
  await expect.poll(async () => (await display()).ad).toBe("none");
  await command("settings", { blockTrackers: false });
  await settled();
  await expect.poll(async () => (await display()).ad).not.toBe("none");
  console.log(
    "PASS: bundled EasyList blocks real ad requests, hides ad elements with CSS, preserves article scripts and content, and removes hiding on per-origin exception/global disable; local fixtures only.",
  );
} finally {
  if (app) await app.close();
  await new Promise((r) => server.close(r));
  await rm(profile, { recursive: true, force: true });
}
