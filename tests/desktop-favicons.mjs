import { readyProfile } from "./desktop-profile.mjs";
import { _electron, expect } from "@playwright/test";
import http from "node:http";
import { mkdtemp, rm, readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const profile = await mkdtemp(path.join(os.tmpdir(), "siam-favicons-"));
await readyProfile(profile);
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAGklEQVR4nGNoWPD/PyWYYdSAUQNGDRguBgAAZPweLu+tah0AAAAASUVORK5CYII=",
  "base64",
);
const icoHeader = Buffer.alloc(22);
icoHeader.writeUInt16LE(1, 2);
icoHeader.writeUInt16LE(1, 4);
icoHeader[6] = icoHeader[7] = 16;
icoHeader.writeUInt16LE(1, 10);
icoHeader.writeUInt16LE(32, 12);
icoHeader.writeUInt32LE(png.length, 14);
icoHeader.writeUInt32LE(22, 18);
const ico = Buffer.concat([icoHeader, png]);
const hits = new Map();
const server = http.createServer((req, res) => {
  const route = new URL(req.url, "http://fixture").pathname;
  hits.set(route, (hits.get(route) || 0) + 1);
  if (route.endsWith(".svg")) {
    res.setHeader("Content-Type", "image/svg+xml");
    // Scripts and external SVG images must not execute or fetch from the decoder.
    res.end(
      `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><script>fetch('${url}/executed')</script><rect width="64" height="64" fill="${route === "/blue.svg" ? "#0000ff" : "#ff0000"}"/><image href="${url}/leaked" width="1" height="1"/></svg>`,
    );
    return;
  }
  if (route.endsWith(".png") && route !== "/broken.png") {
    res.setHeader("Content-Type", "image/png");
    if (route === "/slow.png") {
      setTimeout(() => res.end(png), 700);
      return;
    }
    res.end(png);
    return;
  }
  if (route === "/brand.ico") {
    res.setHeader("Content-Type", "image/x-icon");
    res.end(ico);
    return;
  }
  if (route === "/favicon.ico" || route === "/broken.png") {
    res.writeHead(404);
    res.end();
    return;
  }
  const icons = {
    "/svg": '<link rel="icon" type="image/svg+xml" sizes="any" href="/red.svg">',
    "/ico": '<link rel="icon" href="/brand.ico">',
    "/apple":
      '<base href="/assets/"><link rel="apple-touch-icon" sizes="180x180" href="apple.png">',
    "/rank":
      '<link rel="icon" sizes="16x16" href="/small.png"><link rel="icon" sizes="64x64" href="/large.png">',
    "/fallback":
      '<link rel="icon" href="/broken.png"><link rel="apple-touch-icon" href="/apple.png">',
    "/blocked":
      '<meta http-equiv="Content-Security-Policy" content="img-src \'none\'"><link rel="icon" href="/blocked.png">',
    "/slow": '<link rel="icon" href="/slow.png">',
    "/private": '<link rel="icon" href="/private.png">',
    "/cdn": `<link rel="icon" href="http://localhost:${server.address().port}/cdn.png">`,
  };
  res.setHeader("Content-Type", "text/html");
  res.end(`<title>Icon ${route}</title>${icons[route] || ""}<h1>Icon fixture</h1>`);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const url = `http://127.0.0.1:${server.address().port}`;
let app, page;
async function launch() {
  app = await _electron.launch({
    args: [
      ".",
      ...(process.platform === "linux" && !process.env.DISPLAY
        ? ["--ozone-platform=headless"]
        : []),
    ],
    env: { ...process.env, BRUMA_DATA_DIR: profile },
  });
  page = await app.firstWindow();
  await expect(page.getByRole("heading", { name: "siam", exact: true })).toBeVisible();
}
const command = (a, d) => page.evaluate(([a, d]) => window.bruma.invoke(a, d), [a, d]);
const state = () => command("state");
const tab = async () => {
  const s = await state();
  return s.tabs.find((t) => t.id === s.activeId);
};
const icon = async () => (await tab()).favicon || "";
const guest = (code) =>
  app.evaluate(async ({ webContents }, code) => {
    const wc = webContents.getAllWebContents().find((w) => /^http:/.test(w.getURL()));
    return wc.executeJavaScript(code);
  }, code);
async function visit(route) {
  await command("navigate", url + route);
  await expect.poll(async () => (await tab()).title).toBe(`Icon ${route}`);
  await expect.poll(icon, { timeout: 15000 }).toMatch(/^data:image\/png;base64,/);
  return icon();
}
try {
  await launch();
  await command("settings", { historyDays: 7 });
  const red = await visit("/svg");
  const pixels = await app.evaluate(
    ({ nativeImage }, value) => [
      ...nativeImage
        .createFromDataURL(value)
        .toBitmap()
        .subarray(4 * (32 * 64 + 32), 4 * (32 * 64 + 32) + 4),
    ],
    red,
  );
  expect(pixels).toEqual([0, 0, 255, 255]); // BGRA, genuine SVG pixels rather than a generic icon.
  expect(hits.get("/executed") || 0).toBe(0);
  expect(hits.get("/leaked") || 0).toBe(0);
  await command("bookmark");
  await guest("document.querySelector('link[rel=icon]').href='/blue.svg'");
  await expect.poll(icon, { timeout: 15000 }).not.toBe(red);
  const blue = await icon();
  await expect.poll(async () => (await state()).bookmarks[0].favicon).toBe(blue);
  await expect
    .poll(async () => (await state()).history.find((h) => h.url === url + "/svg")?.favicon)
    .toBe(blue);
  await visit("/apple");
  expect(hits.get("/assets/apple.png")).toBeGreaterThan(0);
  const ranked = await visit("/rank");
  const expectedRaster = await app.evaluate(
    ({ nativeImage }, base64) =>
      nativeImage
        .createFromBuffer(Buffer.from(base64, "base64"))
        .resize({ width: 32, height: 32 })
        .toDataURL(),
    png.toString("base64"),
  );
  expect(ranked).toBe(expectedRaster);
  await visit("/ico");
  expect(hits.get("/large.png")).toBeGreaterThan(0);
  await visit("/fallback");
  await visit("/cdn");
  await command("navigate", url + "/blocked");
  await expect.poll(async () => (await tab()).title).toBe("Icon /blocked");
  await expect.poll(icon).toBe("");
  // Wait for a full metadata polling turn so a late forbidden icon cannot be missed.
  await page.waitForTimeout(1800);
  expect(hits.get("/blocked.png") || 0).toBe(0);
  expect(await icon()).toBe("");
  await command("navigate", url + "/slow");
  await expect.poll(async () => hits.get("/slow.png") || 0).toBeGreaterThan(0);
  await command("navigate", url + "/empty");
  await expect.poll(async () => (await tab()).title).toBe("Icon /empty");
  await page.waitForTimeout(1800);
  expect(await icon()).toBe("");
  await command("new-tab", { private: true });
  await visit("/private");
  expect((await state()).favicons[url + "/private"]).toBeUndefined();
  expect((await state()).history.some((h) => h.url.endsWith("/private"))).toBe(false);
  await command("close-tab", (await tab()).id);
  await app.close();
  app = null;
  const saved = JSON.parse(await readFile(path.join(profile, "preferences.json"), "utf8"));
  expect(saved.bookmarks.find((b) => b.url.endsWith("/svg")).favicon).toBe(blue);
  expect(JSON.stringify(saved)).not.toContain("/private");
  await launch();
  expect((await state()).bookmarks.find((b) => b.url.endsWith("/svg")).favicon).toBe(blue);
  await page.getByRole("button", { name: "Opciones del navegador" }).click();
  await page.getByRole("button", { name: "Marcadores", exact: true }).click();
  await expect(page.locator(".bookmark-entry .site-icon")).toHaveAttribute("src", blue);
  await command("clear-data");
  expect((await state()).favicons).toEqual({});
  expect((await state()).history).toEqual([]);
  expect((await state()).bookmarks[0].favicon).toBe(blue);
  console.log(
    "PASS: real SVG pixels, safe decoder, dynamic icons, Apple/base URLs, resolution, fallback, CDN, CSP, navigation races, private isolation, bookmark/history cache and restart.",
  );
} finally {
  if (app) await app.close();
  await new Promise((r) => server.close(r));
  await rm(profile, { recursive: true, force: true });
}
