// Validate raster dimensions before native decoding. SVG is rasterized only in a sandboxed renderer.
function boundedIcon(bytes) {
  if (!Buffer.isBuffer(bytes) || bytes.length < 24 || bytes.length > 65536) return false;
  const png = (b) =>
    b.length >= 24 &&
    b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) &&
    b.readUInt32BE(16) > 0 &&
    b.readUInt32BE(16) <= 512 &&
    b.readUInt32BE(20) > 0 &&
    b.readUInt32BE(20) <= 512;
  if (png(bytes)) return true;
  if (bytes.readUInt16LE(0) !== 0 || bytes.readUInt16LE(2) !== 1) return false;
  const count = bytes.readUInt16LE(4);
  if (count < 1 || count > 16 || bytes.length < 6 + 16 * count) return false;
  for (let i = 0; i < count; i++) {
    const size = bytes.readUInt32LE(6 + 16 * i + 8),
      offset = bytes.readUInt32LE(6 + 16 * i + 12);
    if (offset < 6 + 16 * count || size < 24 || offset + size > bytes.length) return false;
    const image = bytes.subarray(offset, offset + size);
    if (
      !png(image) &&
      !(
        image.length >= 40 &&
        image.readUInt32LE(0) >= 40 &&
        image.readInt32LE(4) > 0 &&
        image.readInt32LE(4) <= 512 &&
        image.readInt32LE(8) > 0 &&
        image.readInt32LE(8) <= 1024
      )
    )
      return false;
  }
  return true;
}
// Persist only our small, normalized PNGs, never remote URLs or active SVG documents.
function cleanFavicon(value) {
  if (
    typeof value !== "string" ||
    value.length > 24000 ||
    !/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(value)
  )
    return "";
  const bytes = Buffer.from(value.slice(22), "base64");
  return bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) &&
    boundedIcon(bytes) &&
    bytes.readUInt32BE(16) <= 64 &&
    bytes.readUInt32BE(20) <= 64
    ? value
    : "";
}
function iconCandidates(entries, pageURL) {
  let page;
  try {
    page = new URL(pageURL);
  } catch {
    return [];
  }
  if (!["http:", "https:"].includes(page.protocol)) return [];
  const result = new Map();
  for (const entry of (Array.isArray(entries) ? entries : []).slice(0, 64)) {
    try {
      const url = new URL(entry.href, page);
      if (
        url.href.length > 8192 ||
        url.username ||
        url.password ||
        !["http:", "https:"].includes(url.protocol) ||
        (page.protocol === "https:" && url.protocol !== "https:")
      )
        continue;
      const rel = String(entry.rel || "icon")
        .toLowerCase()
        .split(/\s+/);
      if (
        !rel.some((r) => ["icon", "apple-touch-icon", "apple-touch-icon-precomposed"].includes(r))
      )
        continue;
      const sizes = String(entry.sizes || "").toLowerCase();
      const dimensions = [...sizes.matchAll(/(?:^|\s)(\d+)x(\d+)(?=\s|$)/g)]
        .map((m) => Math.min(Number(m[1]), Number(m[2])))
        .filter((n) => n > 0);
      const size = dimensions.length
        ? Math.min(...dimensions.map((n) => (n >= 32 ? n : 10000 + 32 - n)))
        : 20000;
      // Prefer scalable icons and raster sizes at least 32px, then smaller/unspecified icons.
      const score = /(?:^|\s)any(?:\s|$)/.test(sizes) || entry.type === "image/svg+xml" ? 0 : size;
      const previous = result.get(url.href);
      if (!previous || score < previous.score) result.set(url.href, { url: url.href, score });
    } catch {}
  }
  // Chromium's conventional fallback, after all declared choices.
  const fallback = new URL("/favicon.ico", page).href;
  if (!result.has(fallback)) result.set(fallback, { url: fallback, score: Infinity });
  return [...result.values()]
    .sort((a, b) => a.score - b.score)
    .slice(0, 8)
    .map((e) => e.url);
}
module.exports = { boundedIcon, cleanFavicon, iconCandidates };
