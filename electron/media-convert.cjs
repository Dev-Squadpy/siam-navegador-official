const fs = require("node:fs/promises");
const path = require("node:path");
const sharp = require("sharp");
const { PDFDocument } = require("pdf-lib");
const { readArchive, writeArchive, pageNumbers, transcodeArgs } = require("../core/media.cjs");
const { run } = require("../core/media-tools.cjs");
sharp.cache({ memory: 32, files: 0, items: 32 });
const image = (input) =>
  sharp(input, { limitInputPixels: 40000000, failOn: "error", animated: false }).rotate();
const escape = (s) =>
  s.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c],
  );
async function annotate(bytes, marks) {
  if (!marks.length) return bytes;
  const { width, height } = await image(bytes).metadata();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${marks
    .map((m) => {
      const x = m.x * width,
        y = m.y * height,
        w = m.w * width,
        h = m.h * height;
      if (m.type === "text")
        return `<text x="${x}" y="${Math.max(18, y)}" font-family="sans-serif" font-size="${Math.max(16, width * 0.025)}" fill="${m.color}">${escape(m.text)}</text>`;
      return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${m.type === "redact" ? "#000000" : "none"}" stroke="${m.type === "redact" ? "#000000" : m.color}" stroke-width="${Math.max(2, width * 0.004)}"/>`;
    })
    .join("")}</svg>`;
  return image(bytes)
    .composite([{ input: Buffer.from(svg) }])
    .png()
    .toBuffer();
}
let pdfModule;
async function openPDF(filename) {
  const canvas = require("@napi-rs/canvas");
  globalThis.DOMMatrix ||= canvas.DOMMatrix;
  globalThis.ImageData ||= canvas.ImageData;
  globalThis.Path2D ||= canvas.Path2D;
  pdfModule ||= import("pdfjs-dist/legacy/build/pdf.mjs");
  const { getDocument } = await pdfModule;
  const task = getDocument({
    data: new Uint8Array(await fs.readFile(filename)),
    isEvalSupported: false,
    useSystemFonts: true,
    disableFontFace: true,
    maxImageSize: 16000000,
    enableXfa: false,
    stopAtErrors: true,
  });
  const document = await task.promise;
  document.destroy = () => task.destroy();
  return document;
}
async function renderPDF(pdf, number, dpi = 120) {
  const { createCanvas } = require("@napi-rs/canvas");
  const page = await pdf.getPage(number);
  const base = page.getViewport({ scale: 1 });
  const scale = Math.min(dpi / 72, 4096 / base.width, 4096 / base.height);
  const viewport = page.getViewport({ scale });
  const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
  await page.render({
    canvasContext: canvas.getContext("2d"),
    viewport,
    canvasFactory: {
      create: (w, h) => {
        const c = createCanvas(w, h);
        return { canvas: c, context: c.getContext("2d") };
      },
      reset: (target, w, h) => {
        target.canvas.width = w;
        target.canvas.height = h;
      },
      destroy: (target) => {
        target.canvas.width = target.canvas.height = 0;
        target.canvas = null;
        target.context = null;
      },
    },
  }).promise;
  const data = await canvas.encode("png");
  page.cleanup();
  return { data, width: base.width, height: base.height };
}
async function preview(source, page = 1) {
  if (source.size > 100000000 && source.kind !== "video" && source.kind !== "audio")
    throw Error("Archivo demasiado grande para previsualizar.");
  if (source.kind === "image") {
    const data = await image(source.path)
      .resize({ width: 1000, height: 1000, fit: "inside", withoutEnlargement: true })
      .png()
      .toBuffer();
    const meta = await sharp(data).metadata();
    return {
      image: `data:image/png;base64,${data.toString("base64")}`,
      width: meta.width,
      height: meta.height,
      pages: 1,
    };
  }
  if (source.kind === "pdf") {
    const pdf = await openPDF(source.path);
    try {
      if (pdf.numPages > 50 || !Number.isInteger(page) || page < 1 || page > pdf.numPages)
        throw Error("Máximo 50 páginas; elige una página válida.");
      const rendered = await renderPDF(pdf, page, 90);
      return {
        image: `data:image/png;base64,${rendered.data.toString("base64")}`,
        pages: pdf.numPages,
      };
    } finally {
      await pdf.destroy();
    }
  }
  if (source.kind === "archive") {
    const entries = readArchive(await fs.readFile(source.path), source.name);
    return {
      entries: Object.entries(entries).map(([name, data]) => ({ name, size: data.length })),
    };
  }
  return {};
}
async function convert(source, output, o, { signal, ffmpeg, progress = () => {} } = {}) {
  signal?.throwIfAborted();
  if (source.kind === "image") {
    let bytes = await image(source.path).png().toBuffer();
    bytes = await annotate(bytes, o.marks);
    let pipeline = image(bytes);
    if (o.width || o.height)
      pipeline = pipeline.resize({
        width: o.width || undefined,
        height: o.height || undefined,
        fit: "inside",
        withoutEnlargement: true,
      });
    if (o.format === "pdf") {
      const data = await pipeline.png().toBuffer(),
        pdf = await PDFDocument.create();
      const embedded = await pdf.embedPng(data);
      pdf
        .addPage([embedded.width, embedded.height])
        .drawImage(embedded, { x: 0, y: 0, width: embedded.width, height: embedded.height });
      await fs.writeFile(output, await pdf.save());
    } else {
      const format = o.format === "jpg" ? "jpeg" : o.format;
      await pipeline
        .toFormat(format, {
          quality: o.quality,
          compressionLevel: Math.round((o.quality / 100) * 9),
        })
        .toFile(output);
    }
  } else if (["video", "audio"].includes(source.kind)) {
    if (!ffmpeg) throw Error("FFmpeg no está disponible.");
    await run(ffmpeg, transcodeArgs(source.path, output, o), {
      signal,
      timeout: 1800000,
      onLine: (line) => {
        if (line.startsWith("out_time=")) progress(`Procesando ${line.slice(9)}`);
      },
    });
  } else if (source.kind === "pdf") {
    const pdf = await openPDF(source.path),
      result = await PDFDocument.create(),
      entries = Object.create(null);
    try {
      const pages = pageNumbers(o.pages, pdf.numPages);
      if (["png", "jpg"].includes(o.format) && pages.length !== 1)
        throw Error("Elige una página para exportar una imagen; usa ZIP para varias.");
      for (let i = 0; i < pages.length; i++) {
        signal?.throwIfAborted();
        progress(`Página ${i + 1} de ${pages.length}`);
        const number = pages[i],
          rendered = await renderPDF(pdf, number, o.dpi);
        const png = await annotate(
          rendered.data,
          o.marks.filter((m) => m.page === number),
        );
        if (o.format === "pdf") {
          // Fresh document from pixels: no original text, attachments or hidden redacted data.
          const jpeg = await sharp(png).jpeg({ quality: o.quality }).toBuffer();
          const embedded = await result.embedJpg(jpeg);
          result
            .addPage([rendered.width, rendered.height])
            .drawImage(embedded, { x: 0, y: 0, width: rendered.width, height: rendered.height });
        } else if (o.format === "zip") entries[`pagina-${number}.png`] = png;
        else
          await fs.writeFile(
            output,
            o.format === "jpg" ? await sharp(png).jpeg({ quality: o.quality }).toBuffer() : png,
          );
      }
      if (o.format === "pdf") await fs.writeFile(output, await result.save());
      if (o.format === "zip") await fs.writeFile(output, writeArchive(entries, "zip", o.quality));
    } finally {
      await pdf.destroy();
    }
  } else if (source.kind === "archive") {
    const entries = readArchive(await fs.readFile(source.path), source.name);
    await fs.writeFile(output, writeArchive(entries, o.format, o.quality));
  } else throw Error("Este archivo puede incluirse en un ZIP, pero no tiene conversor.");
  signal?.throwIfAborted();
}
async function combine(sources, output, format, signal) {
  if (format === "zip") {
    const entries = Object.create(null);
    let total = 0;
    for (const source of sources) {
      signal?.throwIfAborted();
      total += source.size;
      if (total > 128 * 1024 * 1024) throw Error("Máximo 128 MB por ZIP.");
      if (Object.hasOwn(entries, source.name))
        throw Error("Hay archivos con el mismo nombre; cambia sus nombres antes de agruparlos.");
      entries[source.name] = await fs.readFile(source.path);
    }
    await fs.writeFile(output, writeArchive(entries, "zip"));
  } else if (format === "pdf") {
    const result = await PDFDocument.create();
    let count = 0;
    for (const source of sources) {
      signal?.throwIfAborted();
      if (source.kind === "image") {
        const embedded = await result.embedPng(await image(source.path).png().toBuffer());
        result
          .addPage([embedded.width, embedded.height])
          .drawImage(embedded, { x: 0, y: 0, width: embedded.width, height: embedded.height });
        count++;
      } else if (source.kind === "pdf") {
        const pdf = await openPDF(source.path);
        try {
          if (count + pdf.numPages > 50) throw Error("Máximo 50 páginas.");
          for (let n = 1; n <= pdf.numPages; n++) {
            signal?.throwIfAborted();
            const rendered = await renderPDF(pdf, n);
            const embedded = await result.embedPng(rendered.data);
            result
              .addPage([rendered.width, rendered.height])
              .drawImage(embedded, { x: 0, y: 0, width: rendered.width, height: rendered.height });
            count++;
          }
        } finally {
          await pdf.destroy();
        }
      } else throw Error("PDF solo puede combinar imágenes y documentos PDF.");
      if (count > 50) throw Error("Máximo 50 páginas.");
    }
    await fs.writeFile(output, await result.save());
  } else throw Error("Agrupa como PDF o ZIP.");
}
module.exports = { convert, preview, combine, annotate, openPDF, renderPDF };
