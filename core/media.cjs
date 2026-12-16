const path = require("node:path");
const { gzipSync, gunzipSync } = require("node:zlib");
const { zipSync, unzipSync } = require("fflate");
const FORMATS = Object.freeze({
  image: ["png", "jpg", "webp", "avif", "tiff", "gif", "pdf"],
  video: ["mp4", "webm", "mkv", "mp3", "m4a", "wav", "flac", "ogg", "gif"],
  audio: ["mp3", "m4a", "wav", "flac", "ogg"],
  pdf: ["pdf", "png", "jpg", "zip"],
  archive: ["zip", "tar", "tar.gz"],
});
function kind(filename) {
  const ext = path.extname(filename).toLowerCase();
  if (
    [
      ".png",
      ".jpg",
      ".jpeg",
      ".webp",
      ".avif",
      ".heic",
      ".heif",
      ".tif",
      ".tiff",
      ".gif",
      ".bmp",
    ].includes(ext)
  )
    return "image";
  if ([".mp4", ".webm", ".mkv", ".mov", ".avi", ".m4v", ".mpeg", ".mpg"].includes(ext))
    return "video";
  if ([".mp3", ".m4a", ".aac", ".wav", ".flac", ".ogg", ".opus"].includes(ext)) return "audio";
  if (ext === ".pdf") return "pdf";
  if ([".zip", ".tar", ".tgz"].includes(ext) || filename.toLowerCase().endsWith(".tar.gz"))
    return "archive";
  return "file";
}
function remoteURL(value) {
  if (typeof value !== "string" || value.length > 8192) throw Error("URL no válida.");
  const url = new URL(value);
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password)
    throw Error("Usa una URL HTTP/HTTPS sin credenciales.");
  return url.href;
}
function options(input = {}, type) {
  const format = String(input.format || "").toLowerCase();
  if (!FORMATS[type]?.includes(format)) throw Error("Formato no compatible con este archivo.");
  const number = (key, fallback, min, max) => {
    const n = input[key] === "" || input[key] == null ? fallback : Number(input[key]);
    if (!Number.isFinite(n) || n < min || n > max) throw Error(`Valor no válido: ${key}.`);
    return n;
  };
  const start = number("start", 0, 0, 86400),
    end = number("end", 0, 0, 86400);
  if (end && end <= start) throw Error("El final debe ser posterior al inicio.");
  return {
    format,
    quality: Math.round(number("quality", 80, 10, 100)),
    width: Math.round(number("width", 0, 0, 8192)),
    height: Math.round(number("height", 0, 0, 8192)),
    dpi: Math.round(number("dpi", 120, 72, 200)),
    speed: number("speed", 1, 0.5, 2),
    start,
    end,
    mute: input.mute === true,
    removeMetadata: input.removeMetadata !== false,
    pages: typeof input.pages === "string" ? input.pages.slice(0, 300) : "",
    marks: marks(input.marks),
  };
}
function marks(value) {
  if (value == null) return [];
  if (!Array.isArray(value) || value.length > 100) throw Error("Máximo 100 anotaciones.");
  return value.map((m) => {
    if (!m || !["redact", "box", "text"].includes(m.type)) throw Error("Anotación inválida.");
    const result = {
      type: m.type,
      page: m.page ?? 1,
      color: m.color || "#ff5533",
      text: String(m.text || "").slice(0, 200),
    };
    if (
      !Number.isInteger(result.page) ||
      result.page < 1 ||
      result.page > 50 ||
      !/^#[0-9a-f]{6}$/i.test(result.color)
    )
      throw Error("Anotación inválida.");
    for (const key of ["x", "y", "w", "h"]) {
      result[key] = Number(m[key] ?? 0);
      if (!Number.isFinite(result[key]) || result[key] < 0 || result[key] > 1)
        throw Error("Coordenadas fuera de la imagen.");
    }
    result.w = Math.min(result.w, 1 - result.x);
    result.h = Math.min(result.h, 1 - result.y);
    return result;
  });
}
function pageNumbers(value, count) {
  if (count > 50) throw Error("Máximo 50 páginas por operación.");
  if (!value?.trim()) return Array.from({ length: count }, (_, i) => i + 1);
  const pages = [];
  for (const token of value.split(",")) {
    const match = /^\s*(\d+)(?:\s*-\s*(\d+))?\s*$/.exec(token);
    if (!match) throw Error("Usa páginas como 1-3,5.");
    const first = Number(match[1]),
      last = Number(match[2] || match[1]);
    if (first < 1 || last < first || last > count) throw Error("Página fuera del documento.");
    for (let i = first; i <= last; i++) if (!pages.includes(i)) pages.push(i);
  }
  return pages;
}
function archiveName(name) {
  if (
    typeof name !== "string" ||
    !name ||
    name.length > 240 ||
    /[\\\x00-\x1f\x7f:]/.test(name) ||
    name.startsWith("/") ||
    name.split("/").some((p) => p === ".." || p === "." || !p)
  )
    throw Error("Ruta de archivo comprimido no segura.");
  return name;
}
const MAX_ARCHIVE = 128 * 1024 * 1024;
function readArchive(bytes, filename) {
  if (bytes.length > MAX_ARCHIVE) throw Error("Archivo comprimido demasiado grande (128 MB).");
  let total = 0,
    count = 0;
  const check = (name, size) => {
    archiveName(name);
    total += size;
    if (++count > 1000 || !Number.isSafeInteger(size) || size < 0 || total > MAX_ARCHIVE)
      throw Error("El contenido supera el límite de 128 MB o 1000 archivos.");
  };
  if (filename.toLowerCase().endsWith(".zip")) {
    const entries = unzipSync(bytes, {
      filter: (entry) => {
        if (entry.name.endsWith("/")) return false;
        check(entry.name, entry.originalSize);
        return true;
      },
    });
    let actual = 0;
    for (const [name, data] of Object.entries(entries)) {
      archiveName(name);
      actual += data.length;
    }
    if (actual > MAX_ARCHIVE) throw Error("Contenido demasiado grande.");
    return entries;
  }
  const tar = /\.(tgz|gz)$/i.test(filename)
    ? gunzipSync(bytes, { maxOutputLength: MAX_ARCHIVE })
    : bytes;
  const entries = Object.create(null);
  for (let offset = 0; offset + 512 <= tar.length; ) {
    const header = tar.subarray(offset, offset + 512);
    if (header.every((v) => v === 0)) break;
    const string = (a, b) => header.subarray(a, b).toString("utf8").replace(/\0.*$/s, "");
    const size = parseInt(string(124, 136).trim() || "0", 8),
      type = string(156, 157);
    const prefix = string(345, 500),
      name = (prefix ? prefix + "/" : "") + string(0, 100);
    if (type === "5") {
      offset += 512;
      continue;
    }
    if (type && type !== "0")
      throw Error("TAR admite archivos regulares, sin enlaces ni extensiones especiales.");
    check(name, size);
    if (offset + 512 + size > tar.length) throw Error("TAR incompleto.");
    entries[name] = tar.subarray(offset + 512, offset + 512 + size);
    offset += 512 + Math.ceil(size / 512) * 512;
  }
  return entries;
}
function writeArchive(entries, format, quality = 80) {
  let size = 0;
  if (Object.keys(entries).length > 1000) throw Error("Máximo 1000 archivos.");
  for (const [name, data] of Object.entries(entries)) {
    archiveName(name);
    size += data.length;
  }
  if (size > MAX_ARCHIVE) throw Error("Máximo 128 MB sin comprimir.");
  if (format === "zip")
    return Buffer.from(zipSync(entries, { level: Math.round((quality / 100) * 9) }));
  if (!["tar", "tar.gz"].includes(format)) throw Error("Formato de archivo comprimido no válido.");
  const chunks = [];
  for (const [name, data] of Object.entries(entries)) {
    if (Buffer.byteLength(name) > 100) throw Error("Para TAR, usa nombres de hasta 100 bytes.");
    const header = Buffer.alloc(512);
    header.write(name);
    header.write("0000600\0", 100);
    header.write("0000000\0", 108);
    header.write("0000000\0", 116);
    header.write(data.length.toString(8).padStart(11, "0") + "\0", 124);
    header.write("00000000000\0", 136);
    header.fill(32, 148, 156);
    header.write("0", 156);
    header.write("ustar\0", 257);
    header.write("00", 263);
    const checksum = header.reduce((a, b) => a + b, 0);
    header.write(checksum.toString(8).padStart(6, "0") + "\0 ", 148);
    chunks.push(header, Buffer.from(data), Buffer.alloc((512 - (data.length % 512)) % 512));
  }
  const tar = Buffer.concat([...chunks, Buffer.alloc(1024)]);
  return format === "tar.gz" ? gzipSync(tar, { level: Math.round((quality / 100) * 9) }) : tar;
}
function transcodeArgs(input, output, o) {
  const audio = ["mp3", "m4a", "wav", "flac", "ogg"].includes(o.format);
  const args = [
    "-nostdin",
    "-hide_banner",
    "-loglevel",
    "error",
    "-y",
    "-protocol_whitelist",
    "file,pipe",
    "-format_whitelist",
    "mov,mp4,m4a,3gp,3g2,mj2,matroska,webm,avi,mpeg,mpegvideo,mp3,aac,wav,flac,ogg,gif",
    "-i",
    input,
  ];
  if (o.start) args.push("-ss", String(o.start));
  if (o.end) args.push("-t", String(o.end - o.start));
  args.push("-map_metadata", o.removeMetadata ? "-1" : "0", "-map_chapters", "-1");
  if (o.removeMetadata) args.push("-map_metadata:s", "-1");
  if (audio) {
    args.push("-vn", "-map", "0:a:0");
    const codecs = {
      mp3: ["libmp3lame", "-b:a", `${Math.round(64 + o.quality * 2.56)}k`],
      m4a: ["aac", "-b:a", "192k"],
      wav: ["pcm_s16le"],
      flac: ["flac"],
      ogg: ["libvorbis", "-q:a", "5"],
    };
    args.push("-c:a", ...codecs[o.format]);
    if (o.speed !== 1) args.push("-af", `atempo=${o.speed}`);
  } else {
    const filters = [];
    if (o.width || o.height)
      filters.push(`scale=${o.width || -2}:${o.height || -2}:force_original_aspect_ratio=decrease`);
    if (o.speed !== 1) filters.push(`setpts=PTS/${o.speed}`);
    if (o.format === "gif")
      filters.push("fps=12", "scale=640:-1:force_original_aspect_ratio=decrease");
    if (o.format !== "gif") filters.push("pad=ceil(iw/2)*2:ceil(ih/2)*2");
    if (filters.length) args.push("-vf", filters.join(","));
    args.push("-map", "0:v:0");
    if (o.mute || o.format === "gif") args.push("-an");
    else {
      args.push("-map", "0:a:0?");
      if (o.speed !== 1) args.push("-af", `atempo=${o.speed}`);
    }
    if (o.format !== "gif")
      args.push(
        "-c:v",
        o.format === "webm" ? "libvpx-vp9" : "libx264",
        "-crf",
        String(Math.round(45 - o.quality * 0.3)),
        "-pix_fmt",
        "yuv420p",
        "-c:a",
        o.format === "webm" ? "libopus" : "aac",
      );
    if (o.format === "mp4") args.push("-movflags", "+faststart");
  }
  args.push("-threads", "2", "-progress", "pipe:1", output);
  return args;
}
module.exports = {
  FORMATS,
  kind,
  remoteURL,
  options,
  marks,
  pageNumbers,
  archiveName,
  readArchive,
  writeArchive,
  transcodeArgs,
  MAX_ARCHIVE,
};
