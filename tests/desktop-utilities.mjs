import { readyProfile } from "./desktop-profile.mjs";
import { _electron, expect } from "@playwright/test";
import { mkdtemp, rm, readFile, stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import http from "node:http";
const profile = await mkdtemp(path.join(os.tmpdir(), "siam-tools-"));
await readyProfile(profile);
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAG0lEQVR4nGNocPj/n4ECwESJ5lEDRg0YNWAwGQAA7l0nH5uzX4sAAAAASUVORK5CYII=",
  "base64",
);
const server = http.createServer((req, res) => {
  if (req.url === "/image.png") {
    res.setHeader("content-type", "image/png");
    res.end(png);
    return;
  }
  if (req.url === "/feed") {
    res.setHeader("content-type", "application/rss+xml");
    res.end(
      `<rss><channel><title>Local feed</title><item><title>Local article</title><link>http://127.0.0.1:${server.address().port}/article</link><description>Plain feed text</description></item></channel></rss>`,
    );
    return;
  }
  res.setHeader("content-type", "text/html");
  res.end(
    '<title>Siam tools fixture</title><meta name="theme-color" content="#9988ee"><h1>Article</h1><article>' +
      Array.from(
        { length: 30 },
        () =>
          "<p>Siam utility fixture has searchable words and local content. No private data is sent anywhere.</p>",
      ).join("") +
      '</article><img id="picture" src="/image.png"><script>window.siteMarker=true</script>',
  );
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const url = `http://127.0.0.1:${server.address().port}/`;
let app, page;
try {
  app = await _electron.launch({
    ...(process.env.BRUMA_EXECUTABLE
      ? { executablePath: path.resolve(process.env.BRUMA_EXECUTABLE) }
      : {}),
    args: [
      ...(process.env.BRUMA_EXECUTABLE ? [] : ["."]),
      ...(process.platform === "linux" && !process.env.DISPLAY
        ? ["--ozone-platform=headless"]
        : []),
    ],
    env: { ...process.env, BRUMA_DATA_DIR: profile },
  });
  page = await app.firstWindow();
  page.setDefaultTimeout(15000);
  const command = (a, d) => page.evaluate(([a, d]) => window.bruma.invoke(a, d), [a, d]);
  await expect(page.getByRole("heading", { name: "siam", exact: true })).toBeVisible();
  await command("navigate", url);
  await expect
    .poll(
      async () => {
        const s = await command("state");
        return s.tabs.find((t) => t.id === s.activeId)?.loading;
      },
      { timeout: 20000 },
    )
    .toBe(false);
  const active = (await command("state")).activeId;
  const tool = (type, extra = {}) => command("tool", { type, ...extra });
  const wcEval = async (code) =>
    app.evaluate(
      async ({ webContents }, { url, code }) =>
        webContents
          .getAllWebContents()
          .find((w) => w.getURL() === url)
          .executeJavaScript(code),
      { url, code },
    );
  expect(await wcEval('typeof window.bruma+":"+typeof require')).toBe("undefined:undefined");
  expect((await tool("dom")).text).toContain("window.siteMarker=true");
  expect((await tool("reader")).text).toContain("Siam utility fixture");
  await tool("find", { text: "searchable", next: false });
  await expect.poll(async () => (await command("state")).findResult?.matches).toBe(30);
  await tool("zoom", { factor: 1.2 });
  expect(
    await app.evaluate(
      ({ webContents }, url) =>
        webContents
          .getAllWebContents()
          .find((w) => w.getURL() === url)
          .getZoomFactor(),
      url,
    ),
  ).toBeCloseTo(1.2);
  await tool("zoom", { factor: 1 });
  await expect(tool("translate", { language: "es" })).rejects.toThrow(/Confirma/);
  await tool("source");
  await expect
    .poll(() =>
      app.evaluate(({ BrowserWindow }) =>
        BrowserWindow.getAllWindows().some((w) =>
          w.webContents.getURL().startsWith("view-source:"),
        ),
      ),
    )
    .toBe(true);
  const sourcePrefs = await app.evaluate(({ BrowserWindow }) => {
    const w = BrowserWindow.getAllWindows().find((w) =>
      w.webContents.getURL().startsWith("view-source:"),
    );
    const p = w.webContents.getLastWebPreferences();
    w.close();
    return { node: p.nodeIntegration, sandbox: p.sandbox, preload: !!p.preload };
  });
  expect(sourcePrefs).toEqual({ node: false, sandbox: true, preload: false });
  await tool("viewport", { width: 390, height: 844 });
  expect(await wcEval("innerWidth")).toBe(390);
  await tool("viewport", { width: 0, height: 0 });
  await expect(tool("viewport", { width: 100, height: 844 })).rejects.toThrow(/Dimensiones/);
  await tool("inspect");
  await expect
    .poll(() =>
      app.evaluate(
        ({ webContents }, url) =>
          webContents
            .getAllWebContents()
            .find((w) => w.getURL() === url)
            .isDevToolsOpened(),
        url,
      ),
    )
    .toBe(true);
  await app.evaluate(
    ({ webContents }, url) =>
      webContents
        .getAllWebContents()
        .find((w) => w.getURL() === url)
        .closeDevTools(),
    url,
  );
  await expect
    .poll(() =>
      app.evaluate(
        ({ webContents }, url) =>
          webContents
            .getAllWebContents()
            .find((w) => w.getURL() === url)
            .isDevToolsOpened(),
        url,
      ),
    )
    .toBe(false);
  for (const type of ["capture", "capture-full", "pdf", "save-page"]) {
    const file = path.join(
      profile,
      `saved-${type}.${type === "pdf" ? "pdf" : type === "save-page" ? "html" : "png"}`,
    );
    await app.evaluate(({ dialog }, file) => {
      dialog.showSaveDialog = async () => ({ canceled: false, filePath: file });
    }, file);
    console.log("Checking", type);
    await tool(type);
    const bytes = await readFile(file);
    expect(bytes.length).toBeGreaterThan(20);
    if (type.startsWith("capture")) expect(bytes.subarray(1, 4).toString()).toBe("PNG");
    if (type === "pdf") expect(bytes.subarray(0, 4).toString()).toBe("%PDF");
  }
  const preview = await tool("preview-capture");
  expect(preview.image).toMatch(/^data:image\/png/);
  await tool("capture-area", { url, rect: { x: 0, y: 0, width: 80, height: 50 } });
  const imagePath = path.join(profile, "downloaded-image.png");
  await app.evaluate(
    ({ Menu, dialog, webContents }, { url, imagePath }) => {
      dialog.showSaveDialog = async () => ({ canceled: false, filePath: imagePath });
      dialog.showMessageBoxSync = (_parent, options) => options.buttons.indexOf("Guardar original");
      const original = Menu.buildFromTemplate;
      Menu.buildFromTemplate = (template) => {
        globalThis.__siamMenu = template;
        return { popup() {} };
      };
      try {
        webContents
          .getAllWebContents()
          .find((w) => w.getURL() === url)
          .emit(
            "context-menu",
            {},
            {
              x: 10,
              y: 10,
              selectionText: "",
              linkURL: "",
              mediaType: "image",
              srcURL: url + "image.png",
              isEditable: false,
            },
          );
      } finally {
        Menu.buildFromTemplate = original;
      }
    },
    { url, imagePath },
  );
  const labels = await app.evaluate(() =>
    globalThis.__siamMenu.map((i) => i.label).filter(Boolean),
  );
  expect(labels).toContain("Guardar imagen como…");
  expect(labels).toContain("Inspeccionar elemento");
  await app.evaluate(() =>
    globalThis.__siamMenu.find((i) => i.label === "Guardar imagen como…").click(),
  );
  await expect
    .poll(async () => {
      try {
        return (await stat(imagePath)).size;
      } catch {
        return 0;
      }
    })
    .toBeGreaterThan(20);
  await page.getByRole("button", { name: "Opciones del navegador", exact: true }).click();
  await page.getByRole("button", { name: "Herramientas", exact: true }).click();
  await page.getByRole("button", { name: "Notas", exact: true }).click();
  await page.getByLabel("Título de nota", { exact: true }).fill("Mi nota local");
  await page.getByLabel("Contenido de nota", { exact: true }).fill("Idea guardada desde Siam");
  await page.getByRole("button", { name: "Guardar nota", exact: true }).click();
  await expect(page.getByText("Mi nota local", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Cerrar panel", exact: true }).click();
  const feedId = crypto.randomUUID();
  await command("organizer", { feeds: [{ id: feedId, url: url + "feed" }] });
  await command("refresh-feed", feedId);
  expect((await command("state")).organizer.feeds[0].items[0].title).toBe("Local article");
  const chain = crypto.randomUUID();
  await command("organizer", {
    chains: [{ id: chain, title: "Night", steps: ["new-tab", "theme-dark"] }],
  });
  await command("run-chain", chain);
  expect((await command("state")).settings.theme).toBe("dusk");
  const ids = [active];
  for (let i = 0; i < 3; i++) {
    await command("new-tab");
    await command("navigate", url + "?tile=" + i);
    ids.push((await command("state")).activeId);
  }
  await command("tile-tabs", ids);
  expect((await command("state")).splitIds).toHaveLength(4);
  await expect(page.locator(".split-pane")).toHaveCount(4);
  await command("unsplit");
  await command("home");
  await expect(page.getByRole("heading", { name: "siam", exact: true })).toBeVisible();
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setSize(1280, 900));
  await command("settings", { theme: "paper", themeMode: "manual" });
  await page.screenshot({ path: "artifacts/siam-0.11-home.png", animations: "disabled" });
  const exported = await command("export-personal-data");
  expect(exported.organizer.notes[0].title).toBe("Mi nota local");
  expect(exported.cookies).toBeUndefined();
  expect(exported.permissions).toBeUndefined();
  await command("new-tab", { private: true });
  await command("navigate", url + "?private=home");
  await expect
    .poll(
      async () => {
        const s = await command("state");
        return s.tabs.find((t) => t.id === s.activeId).loading;
      },
      { timeout: 20000 },
    )
    .toBe(false);
  const privateId = (await command("state")).activeId;
  await app.evaluate(
    ({ session }, { id, url }) =>
      session.fromPartition(`private-${id}`).cookies.set({ url, name: "private_home", value: "1" }),
    { id: privateId, url },
  );
  await expect(command("export-personal-data")).rejects.toThrow(/normal/);
  await expect(tool("translate", { language: "es", consent: true })).rejects.toThrow(/normal/);
  await command("home");
  await command("close-tab", privateId);
  expect(
    await app.evaluate(
      ({ session }, { id, url }) => session.fromPartition(`private-${id}`).cookies.get({ url }),
      { id: privateId, url },
    ),
  ).toEqual([]);
  await app.close();
  app = null;
  const saved = JSON.parse(await readFile(path.join(profile, "preferences.json"), "utf8"));
  expect(saved.organizer.notes[0].body).toBe("Idea guardada desde Siam");
  console.log(
    "PASS: isolated source/inspector, DOM/reader/find/zoom, visible/full/cropped PNG, PDF/HTML save, real image context download, translator consent, notes persistence, RSS, command chains, four-page mosaic and bounded exports.",
  );
} finally {
  if (app) await app.close();
  await new Promise((r) => server.close(r));
  await rm(profile, { recursive: true, force: true });
}
