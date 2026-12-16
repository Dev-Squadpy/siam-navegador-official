import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile, stat, rm } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import sharp from "sharp";
import { PDFDocument } from "pdf-lib";
import { zipSync } from "fflate";
import {
  options,
  remoteURL,
  pageNumbers,
  readArchive,
  writeArchive,
  transcodeArgs,
} from "../core/media.cjs";
import { convert, preview, openPDF, combine } from "../electron/media-convert.cjs";
import { createMedia } from "../electron/media.cjs";
import { run, tools, installYtdlp } from "../core/media-tools.cjs";

test("media options reject injected commands, unsafe URLs, invalid pages and annotations", () => {
  for (const url of ["file:///etc/passwd", "https://u:p@example.com/", "javascript:alert(1)"])
    assert.throws(() => remoteURL(url));
  assert.equal(remoteURL("https://example.com/video"), "https://example.com/video");
  assert.throws(() => options({ format: "mp4;touch /tmp/injection" }, "video"));
  assert.throws(() => options({ format: "mp4", start: 10, end: 5 }, "video"));
  assert.throws(() => options({ format: "png", marks: [{ type: "text", x: 2 }] }, "image"));
  assert.deepEqual(pageNumbers("3,1-2", 4), [3, 1, 2]);
  assert.throws(() => pageNumbers("1-10000", 4));
  const args = transcodeArgs(
    "/tmp/file name.mp4",
    "/tmp/out.mp3",
    options({ format: "mp3", speed: 1.5 }, "video"),
  );
  assert.ok(args.includes("file,pipe"));
  assert.ok(args.includes("-format_whitelist"));
  assert.ok(args.includes("atempo=1.5"));
});
test("ZIP/TAR round trips preserve files; traversal, links and expansion limits are rejected", () => {
  const entries = {
    "carpeta/nota.txt": Buffer.from("local"),
    "imagen.bin": Buffer.from([1, 2, 3]),
  };
  for (const format of ["zip", "tar", "tar.gz"]) {
    const read = readArchive(writeArchive(entries, format), "sample." + format);
    for (const key of Object.keys(entries)) assert.deepEqual(Buffer.from(read[key]), entries[key]);
  }
  assert.throws(() => readArchive(zipSync({ "../escape": Buffer.from("no") }), "bad.zip"));
  const linked = writeArchive({ link: Buffer.from("target") }, "tar");
  linked[156] = 50;
  assert.throws(() => readArchive(linked, "bad.tar"), /enlaces/);
  const bomb = Buffer.from(zipSync({ bomb: new Uint8Array(100) }));
  const central = bomb.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02]));
  bomb.writeUInt32LE(200000000, central + 24);
  assert.throws(() => readArchive(bomb, "bomb.zip"), /límite/);
});
test("image conversion changes format, strips EXIF and permanently applies redaction", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "siam-image-test-"));
  try {
    const input = path.join(dir, "photo.jpg"),
      output = path.join(dir, "result.webp");
    await sharp({ create: { width: 100, height: 80, channels: 3, background: "#ff0000" } })
      .withExif({ IFD0: { Artist: "Private Artist" } })
      .jpeg()
      .toFile(input);
    assert.ok((await sharp(input).metadata()).exif);
    await convert(
      { path: input, kind: "image" },
      output,
      options(
        { format: "webp", marks: [{ type: "redact", x: 0.2, y: 0.2, w: 0.6, h: 0.6 }] },
        "image",
      ),
    );
    const meta = await sharp(output).metadata();
    assert.equal(meta.format, "webp");
    assert.equal(meta.exif, undefined);
    const { data, info } = await sharp(output)
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const pixel = (40 * info.width + 50) * info.channels;
    assert.ok(data[pixel] < 10 && data[pixel + 1] < 10 && data[pixel + 2] < 10);
    assert.equal((await sharp(input).metadata()).exif.toString().includes("Private Artist"), true);
    const avif = path.join(dir, "result.avif");
    await convert(
      { path: input, kind: "image" },
      avif,
      options({ format: "avif", width: 50 }, "image"),
    );
    assert.equal((await sharp(avif).metadata()).width, 50);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
test("PDF redaction rebuilds pages from pixels, removing underlying text and metadata; merge works", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "siam-pdf-test-"));
  try {
    const input = path.join(dir, "private.pdf"),
      output = path.join(dir, "redacted.pdf"),
      pdf = await PDFDocument.create();
    pdf.setAuthor("Private Author");
    pdf.addPage([200, 150]).drawText("SECRET TEXT", { x: 20, y: 80, size: 12 });
    await writeFile(input, await pdf.save());
    const source = { path: input, kind: "pdf", size: (await stat(input)).size };
    assert.equal((await preview(source)).pages, 1);
    await convert(
      source,
      output,
      options({ format: "pdf", marks: [{ type: "redact", x: 0, y: 0, w: 1, h: 1 }] }, "pdf"),
    );
    const doc = await openPDF(output);
    try {
      assert.equal((await (await doc.getPage(1)).getTextContent()).items.length, 0);
      assert.equal((await doc.getMetadata()).info.Author, undefined);
    } finally {
      await doc.destroy();
    }
    const merged = path.join(dir, "merged.pdf");
    await combine([source, source], merged, "pdf");
    assert.equal((await PDFDocument.load(await readFile(merged))).getPageCount(), 2);
    const pages = path.join(dir, "pages.zip");
    await convert(source, pages, options({ format: "zip" }, "pdf"));
    assert.ok(readArchive(await readFile(pages), "pages.zip")["pagina-1.png"]);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
test("real FFmpeg conversion extracts audio with fixed arguments and no network protocols", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "siam-audio-test-"));
  const ffmpeg = (await tools(dir)).ffmpeg;
  try {
    const input = path.join(dir, "tone.wav"),
      output = path.join(dir, "tone.mp3");
    const wav = Buffer.alloc(44 + 16000);
    wav.write("RIFF");
    wav.writeUInt32LE(wav.length - 8, 4);
    wav.write("WAVEfmt ", 8);
    wav.writeUInt32LE(16, 16);
    wav.writeUInt16LE(1, 20);
    wav.writeUInt16LE(1, 22);
    wav.writeUInt32LE(8000, 24);
    wav.writeUInt32LE(16000, 28);
    wav.writeUInt16LE(2, 32);
    wav.writeUInt16LE(16, 34);
    wav.write("data", 36);
    wav.writeUInt32LE(16000, 40);
    await writeFile(input, wav);
    await convert({ path: input, kind: "audio" }, output, options({ format: "mp3" }, "audio"), {
      ffmpeg,
    });
    assert.ok((await stat(output)).size > 100);
    assert.equal((await readFile(input)).length, wav.length);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
test("metadata removal strips both global and per-stream video tags", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "siam-video-tags-"));
  try {
    const ffmpeg = (await tools(dir)).ffmpeg;
    const input = path.join(dir, "tagged.mp4"),
      output = path.join(dir, "clean.mp4");
    await run(ffmpeg, [
      "-nostdin",
      "-y",
      "-hide_banner",
      "-loglevel",
      "error",
      "-f",
      "lavfi",
      "-i",
      "color=c=blue:s=32x32:d=0.2",
      "-metadata",
      "title=PRIVATE GLOBAL",
      "-metadata:s:v:0",
      "handler_name=PRIVATE STREAM",
      "-c:v",
      "libx264",
      input,
    ]);
    const original = await readFile(input);
    assert.ok(original.includes(Buffer.from("PRIVATE GLOBAL")));
    assert.ok(original.includes(Buffer.from("PRIVATE STREAM")));
    await convert(
      { path: input, kind: "video" },
      output,
      options({ format: "mp4", removeMetadata: true }, "video"),
      { ffmpeg },
    );
    const cleaned = await readFile(output);
    assert.equal(cleaned.includes(Buffer.from("PRIVATE GLOBAL")), false);
    assert.equal(cleaned.includes(Buffer.from("PRIVATE STREAM")), false);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("installer refuses a mismatched official checksum and never leaves an executable", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "siam-engine-test-"));
  try {
    const filename =
      process.platform === "win32"
        ? "yt-dlp.exe"
        : process.platform === "darwin"
          ? "yt-dlp_macos"
          : process.arch === "arm64"
            ? "yt-dlp_linux_aarch64"
            : "yt-dlp_linux";
    await assert.rejects(
      installYtdlp(
        dir,
        async (url) =>
          new Response(
            url.endsWith("SUMS") ? `${"0".repeat(64)}  ${filename}\n` : "not a verified binary",
          ),
      ),
      /SHA-256/,
    );
    await assert.rejects(
      stat(path.join(dir, process.platform === "win32" ? "yt-dlp.exe" : "yt-dlp")),
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
test("media capabilities hide paths, preserve originals and cancel an open save without committing", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "siam-media-job-"));
  let resolveSave;
  const media = createMedia({
    dialog: {
      showSaveDialog: () =>
        new Promise((r) => {
          resolveSave = r;
        }),
    },
    getWindow: () => null,
    getDirectory: () => dir,
    getToolsDirectory: () => dir,
    changed() {},
    guard() {},
  });
  try {
    const input = path.join(dir, "source.png");
    await sharp({ create: { width: 20, height: 20, channels: 3, background: "red" } })
      .png()
      .toFile(input);
    const id = await media.add(input);
    assert.equal(media.snapshot().sources[0].path, undefined);
    const { id: job } = media.convert(id, { format: "jpg" });
    for (let i = 0; i < 200 && !resolveSave; i++) await new Promise((r) => setTimeout(r, 10));
    assert.ok(resolveSave);
    media.cancel(job);
    for (let i = 0; i < 200 && media.snapshot().jobs[0].status !== "cancelled"; i++)
      await new Promise((r) => setTimeout(r, 10));
    assert.equal(media.snapshot().jobs[0].status, "cancelled");
    resolveSave({ canceled: false, filePath: path.join(dir, "late.jpg") });
    await new Promise((r) => setImmediate(r));
    await assert.rejects(stat(path.join(dir, "late.jpg")));
    assert.ok((await stat(input)).size > 0);
    assert.throws(() => media.convert("arbitrary-path", { format: "jpg" }));
  } finally {
    await media.dispose();
    await rm(dir, { recursive: true, force: true });
  }
});
