import { readyProfile } from "./desktop-profile.mjs";
import { _electron, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import http from "node:http";
import { mkdtemp, readFile, writeFile, stat, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { PDFDocument } from "pdf-lib";
import { zipSync } from "fflate";
import { run, tools } from "../core/media-tools.cjs";

// Metadata assertions read exported files in this Node process. libvips' cache
// can retain their file handles after Electron exits, preventing Windows cleanup.
sharp.cache(false);

const dir = await mkdtemp(path.join(os.tmpdir(), "siam-media-desktop-"));
await readyProfile(path.join(dir, "profile"));
const photo = path.join(dir, "photo.png"),
  pdf = path.join(dir, "document.pdf"),
  archive = path.join(dir, "notes.zip"),
  video = path.join(dir, "fixture.mp4");
await sharp({ create: { width: 160, height: 100, channels: 3, background: "#d04020" } })
  .png()
  .toFile(photo);
const document = await PDFDocument.create();
document.addPage([200, 150]).drawText("Private document text", { x: 10, y: 70, size: 10 });
await writeFile(pdf, await document.save());
await writeFile(archive, zipSync({ "notes/local.txt": Buffer.from("local archive content") }));
const ffmpeg = (await tools(dir)).ffmpeg;
await run(ffmpeg, [
  "-nostdin",
  "-y",
  "-hide_banner",
  "-loglevel",
  "error",
  "-f",
  "lavfi",
  "-i",
  "color=c=blue:s=96x64:r=10:d=1",
  "-f",
  "lavfi",
  "-i",
  "sine=frequency=440:duration=1",
  "-c:v",
  "libx264",
  "-pix_fmt",
  "yuv420p",
  "-c:a",
  "aac",
  "-shortest",
  video,
]);
const png = await readFile(photo),
  mp4 = await readFile(video);
const server = http.createServer((req, res) => {
  if (req.url === "/fixture.mp4") {
    res.setHeader("Content-Type", "video/mp4");
    res.setHeader("Content-Length", mp4.length);
    res.end(req.method === "HEAD" ? undefined : mp4);
    return;
  }
  if (req.url === "/download") {
    res.setHeader("Content-Type", "image/png");
    res.setHeader("Content-Disposition", 'attachment; filename="downloaded.png"');
    res.end(png);
    return;
  }
  res.setHeader("Content-Type", "text/html");
  res.end("<title>Media fixture</title><h1>Local media</h1>");
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}`;
let app, page;
const errors = [];
const command = (a, d) => page.evaluate(([a, d]) => window.bruma.invoke(a, d), [a, d]);
const media = async () => (await command("state")).media;
async function finish(id) {
  await expect
    .poll(async () => (await media()).jobs.find((j) => j.id === id)?.status, { timeout: 60000 })
    .toBe("completed");
}
async function pick(filename) {
  await app.evaluate(({ dialog }, filename) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [filename] });
  }, filename);
  await page.getByRole("button", { name: "Elegir archivos", exact: true }).click();
  try {
    await expect
      .poll(async () => (await media()).sources.some((s) => s.name === path.basename(filename)), {
        timeout: 20000,
      })
      .toBe(true);
  } catch (error) {
    console.log(
      "Picker diagnostic:",
      JSON.stringify(await media()),
      await page.locator(".toast").allTextContents(),
    );
    throw error;
  }
}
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
    env: { ...process.env, BRUMA_DATA_DIR: path.join(dir, "profile") },
    timeout: 30000,
  });
  page = await app.firstWindow();
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (msg) => {
    if (msg.text().startsWith("Preview diagnostic:")) console.log(msg.text());
  });
  await page.evaluate(() => {
    let last = "";
    new MutationObserver(() => {
      const text = document.querySelector(".toast")?.textContent;
      if (text && text !== last) {
        last = text;
        console.log("Preview diagnostic:", text.slice(0, 250));
      }
    }).observe(document.body, { childList: true, subtree: true });
  });
  await expect(page.getByRole("heading", { name: "siam", exact: true })).toBeVisible();
  await app.evaluate(({ dialog }, dir) => {
    let count = 0;
    dialog.showSaveDialog = async (_window, o) => ({
      canceled: false,
      filePath: dir + "/saved-" + ++count + "-" + o.defaultPath.replace(/.*[/\\]/, ""),
    });
  }, dir);
  await page.getByRole("button", { name: "Opciones del navegador" }).click();
  await page.getByRole("button", { name: "Herramientas", exact: true }).click();
  await page.getByRole("button", { name: "Descargar y convertir", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Descargas y conversión" })).toBeVisible();
  await expect.poll(async () => (await media()).capabilities.ffmpeg, { timeout: 30000 }).toBe(true);
  await page.getByRole("button", { name: "Convertir y editar", exact: true }).click();
  await pick(photo);
  await expect(page.getByLabel("Vista previa del archivo para anotar")).toBeVisible({
    timeout: 20000,
  });
  await page.getByRole("button", { name: "WEBP", exact: true }).click();
  await page.getByRole("button", { name: "Añadir zona central", exact: true }).click();
  await page.getByRole("button", { name: "Convertir y guardar WEBP", exact: true }).click();
  let id = (await media()).jobs[0].id;
  await finish(id);
  expect((await sharp(path.join(dir, (await media()).jobs[0].filename)).metadata()).format).toBe(
    "webp",
  );
  await page.screenshot({ path: "artifacts/siam-media-studio.png" });
  const accessibility = await new AxeBuilder({ page })
    .setLegacyMode(true)
    .include(".media-studio")
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  expect(accessibility.violations).toEqual([]);
  await pick(pdf);
  await expect(page.getByLabel("Vista previa del archivo para anotar")).toBeVisible({
    timeout: 20000,
  });
  await page.getByRole("button", { name: "Añadir zona central", exact: true }).click();
  await page.getByRole("button", { name: "Convertir y guardar PDF", exact: true }).click();
  id = (await media()).jobs[0].id;
  await finish(id);
  expect(
    (
      await PDFDocument.load(await readFile(path.join(dir, (await media()).jobs[0].filename)))
    ).getPageCount(),
  ).toBe(1);
  await pick(archive);
  await page.getByRole("button", { name: "Extraer notes/local.txt", exact: true }).click();
  id = (await media()).jobs[0].id;
  await finish(id);
  expect(await readFile(path.join(dir, (await media()).jobs[0].filename), "utf8")).toBe(
    "local archive content",
  );
  // Exercise the real File -> sandboxed preload -> native capability drop path.
  await page.evaluate(() => {
    const input = document.createElement("input");
    input.type = "file";
    input.id = "media-test-input";
    document.body.append(input);
  });
  await page.locator("#media-test-input").setInputFiles(video);
  await page.evaluate(() => {
    const transfer = new DataTransfer();
    transfer.items.add(document.querySelector("#media-test-input").files[0]);
    document.querySelector(".media-drop").dispatchEvent(
      new DragEvent("drop", {
        bubbles: true,
        cancelable: true,
        dataTransfer: transfer,
        altKey: true,
        shiftKey: true,
      }),
    );
    document.querySelector("#media-test-input").remove();
  });
  await expect
    .poll(async () => (await media()).sources.some((s) => s.name === "fixture.mp4"))
    .toBe(true);
  await page.getByRole("button", { name: "MP3", exact: true }).click();
  await page.getByRole("button", { name: "Convertir y guardar MP3", exact: true }).click();
  id = (await media()).jobs[0].id;
  await finish(id);
  expect((await stat(path.join(dir, (await media()).jobs[0].filename))).size).toBeGreaterThan(100);
  // Genuine yt-dlp extraction and download, using our own local video.
  if (!(await media()).capabilities.ytdlp)
    throw Error("SIAM_YTDLP_PATH must select a verified yt-dlp for desktop-media validation");
  await page.getByRole("button", { name: "Vídeo por enlace", exact: true }).click();
  await page.getByLabel("Enlace del vídeo", { exact: true }).fill(base + "/fixture.mp4");
  await page.getByRole("button", { name: "Ver formatos", exact: true }).click();
  await expect(
    page.getByRole("combobox", { name: "Resolución y formato", exact: true }),
  ).toBeVisible({
    timeout: 30000,
  });
  await page
    .getByRole("combobox", { name: "Resolución y formato", exact: true })
    .selectOption("mp3");
  await page.getByRole("button", { name: "Descargar en el formato elegido", exact: true }).click();
  id = (await media()).jobs[0].id;
  await finish(id);
  expect((await stat(path.join(dir, (await media()).jobs[0].filename))).size).toBeGreaterThan(100);
  await command("media-capture", true);
  await command("navigate", base);
  await expect.poll(async () => (await command("state")).tabs[0].title).toBe("Media fixture");
  await app.evaluate(
    ({ webContents }, base) =>
      webContents
        .getAllWebContents()
        .find((w) => w.getURL() === base + "/")
        .downloadURL(base + "/download"),
    base,
  );
  await expect
    .poll(async () => (await command("state")).downloads[0]?.status, { timeout: 15000 })
    .toBe("ready");
  await expect(
    page.getByRole("combobox", { name: "Archivo del taller", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "JPG", exact: true }).click();
  await page.getByRole("button", { name: "Convertir y guardar JPG", exact: true }).click();
  id = (await media()).jobs[0].id;
  await finish(id);
  expect((await sharp(path.join(dir, (await media()).jobs[0].filename)).metadata()).format).toBe(
    "jpeg",
  );
  await command("new-tab", { private: true });
  await expect(command("media-pick")).rejects.toThrow(/pestaña normal/);
  await expect(command("media-probe", { url: base + "/fixture.mp4" })).rejects.toThrow(
    /pestaña normal/,
  );
  expect(errors).toEqual([]);
  console.log(
    "PASS: media UI + accessibility, image/PDF redaction and export, archive extraction, native file drop, real FFmpeg + yt-dlp local video download, convert-before-save and private guards.",
  );
} finally {
  if (app) await app.close();
  await new Promise((r) => server.close(r));
  await rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
