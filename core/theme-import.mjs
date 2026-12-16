import { Unzip, UnzipInflate } from "fflate";
import { hexColor } from "./workbench.mjs";
import { cleanPersonalization, cleanSoundFiles } from "./personalization.mjs";
// No files are written to disk. Only bounded, declared visual/audio resources are decoded.
export function unpackTheme(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length > 10_000_000)
    throw Error("Máximo 10 MB por paquete.");
  if (bytes[0] !== 80 || bytes[1] !== 75)
    throw Error("Usa ZIP o XPI de tema; CRX y extensiones ejecutables no se instalan.");
  const files = new Map();
  let count = 0,
    total = 0;
  const unzip = new Unzip((file) => {
    if (++count > 256 || /(^\/|\\|(^|\/)\.\.?(\/|$)|:)/.test(file.name) || files.has(file.name))
      throw Error("Rutas o cantidad de archivos no válidas.");
    if (file.name.endsWith("/")) return;
    // Ignore code and every undeclared file type, without decompressing it.
    if (!/\.(json|png|jpe?g|webp|wav|mp3|ogg)$/i.test(file.name)) return;
    const chunks = [];
    let size = 0;
    file.ondata = (err, data, final) => {
      if (err) throw err;
      size += data.length;
      total += data.length;
      if (size > 3_000_000 || total > 12_000_000)
        throw Error("El contenido descomprimido supera el límite.");
      chunks.push(data);
      if (final) {
        const out = new Uint8Array(size);
        let i = 0;
        for (const c of chunks) {
          out.set(c, i);
          i += c.length;
        }
        files.set(file.name, out);
      }
    };
    if (file.originalSize > 3_000_000) throw Error("El contenido descomprimido supera el límite.");
    file.start();
  });
  unzip.register(UnzipInflate);
  for (let offset = 0; offset < bytes.length; offset += 1024)
    unzip.push(bytes.subarray(offset, offset + 1024), offset + 1024 >= bytes.length);
  return files;
}
function dataURL(path, files) {
  if (typeof path !== "string" || /(^\/|\\|(^|\/)\.\.?(\/|$)|:)/.test(path)) return "";
  const bytes = files.get(path);
  if (!bytes) return "";
  const ext = path.split(".").at(-1).toLowerCase();
  const mime = {
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    webp: "image/webp",
    wav: "audio/wav",
    mp3: "audio/mpeg",
    ogg: "audio/ogg",
  }[ext];
  if (!mime) return "";
  let text = "";
  for (let i = 0; i < bytes.length; i += 8192)
    text += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return `data:${mime};base64,${btoa(text)}`;
}
function color(value) {
  if (
    Array.isArray(value) &&
    value.length >= 3 &&
    value.slice(0, 3).every((v) => Number.isInteger(v) && v >= 0 && v <= 255)
  )
    return (
      "#" +
      value
        .slice(0, 3)
        .map((v) => v.toString(16).padStart(2, "0"))
        .join("")
    );
  return hexColor(value);
}
function hsl(value) {
  if (!value || ![value.h, value.s, value.l].every(Number.isFinite)) return "";
  const h = ((value.h % 360) + 360) % 360,
    s = Math.min(100, Math.max(0, value.s)) / 100,
    l = Math.min(100, Math.max(0, value.l)) / 100;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => {
    const k = (n + h / 30) % 12;
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))))
      .toString(16)
      .padStart(2, "0");
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}
export function convertTheme(manifest, files = new Map()) {
  if (!manifest || typeof manifest !== "object" || Array.isArray(manifest))
    throw Error("Manifiesto de tema no válido.");
  if (
    manifest.background ||
    manifest.content_scripts ||
    manifest.permissions?.length ||
    manifest.host_permissions?.length
  )
    throw Error(
      "Este paquete contiene código o permisos de extensión. Solo se importan temas y mods de apariencia.",
    );
  const appearance = {},
    warnings = [];
  let source = "";
  if (manifest.theme?.colors || manifest.theme?.images) {
    source = manifest.browser_specific_settings ? "Firefox" : "Chrome / Firefox";
    const c = manifest.theme.colors || {};
    appearance.customAccent = color(
      c.toolbar_field_focus || c.tab_line || c.bookmark_text || c.button_background_active,
    );
    appearance.customBackground = color(c.frame || c.toolbar);
    appearance.customForeground = color(c.tab_background_text || c.tab_text || c.toolbar_text);
    const bg = dataURL(
      manifest.theme.images?.theme_ntp_background ||
        manifest.theme.images?.additional_backgrounds?.[0] ||
        manifest.theme.images?.theme_frame,
      files,
    );
    if (bg) appearance.wallpaperImage = bg;
  } else if (manifest.mod?.payload) {
    source = "Opera GX";
    const p = manifest.mod.payload,
      t = p.theme?.dark || p.theme?.light;
    appearance.customAccent = hsl(t?.gx_accent);
    appearance.customBackground = hsl(t?.gx_secondary_base);
    appearance.customForeground = "#f1f2f8";
    appearance.theme = "dusk";
    const w = p.wallpaper?.dark || p.wallpaper?.light;
    appearance.wallpaperImage =
      dataURL(w?.image || w?.first_frame, files) || dataURL(w?.first_frame, files);
    const mapping = {
      key: p.keyboard_sounds?.TYPING_LETTER,
      click: p.browser_sounds?.CLICK,
      tab: p.browser_sounds?.TAB_INSERT,
      notification: p.browser_sounds?.IMPORTANT_CLICK,
      window: p.browser_sounds?.LEVEL_UPGRADE,
    };
    const sounds = {};
    for (const [key, paths] of Object.entries(mapping)) {
      const path = Array.isArray(paths) ? paths[0] : paths;
      const data = dataURL(path, files);
      if (data) sounds[key] = { name: String(path).split("/").at(-1), data };
    }
    const clean = cleanSoundFiles(sounds);
    if (Object.keys(clean).length) {
      appearance.soundFiles = clean;
      appearance.soundMode = "individual";
      appearance.soundPack = "soft";
    }
    if (p.background_music)
      warnings.push(
        "La música multicapa no se importa; puedes cargar una pista desde Música de fondo.",
      );
    if (p.shaders || p.page_styles)
      warnings.push(
        "Shaders GX y estilos web no se ejecutan: usa el laboratorio GLSL y los estilos por sitio de Siam.",
      );
    warnings.push(
      "Se importa la primera variante de cada efecto; hasta 250 KB. No incluye vídeo, cursores GX ni integración RGB de hardware.",
    );
  } else throw Error("No es un tema Chrome/Firefox ni un mod Opera GX reconocido.");
  if (appearance.wallpaperImage) {
    const image = cleanPersonalization({
      wallpaperImage: appearance.wallpaperImage,
    }).wallpaperImage;
    if (image) {
      appearance.wallpaperImage = image;
      appearance.wallpaper = "image";
    } else {
      delete appearance.wallpaperImage;
      warnings.push("Fondo omitido: usa una imagen raster válida de hasta 2 MB.");
    }
  }
  for (const k of Object.keys(appearance)) if (!appearance[k]) delete appearance[k];
  if (!Object.keys(appearance).length)
    throw Error("No hay recursos de apariencia compatibles en este paquete.");
  warnings.push(
    "Conversión a Siam: las imágenes de marco se usan como fondo de inicio y los colores pueden variar. No instala extensiones de las tiendas.",
  );
  return {
    name: typeof manifest.name === "string" ? manifest.name.slice(0, 80) : "Tema importado",
    source,
    appearance,
    warnings,
  };
}
export function importThemePackage(bytes) {
  const files = unpackTheme(bytes);
  const manifests = [...files.keys()].filter(
    (p) => p === "manifest.json" || p.endsWith("/manifest.json"),
  );
  if (manifests.length !== 1) throw Error("El paquete debe contener un único manifest.json.");
  const name = manifests[0],
    raw = files.get(name);
  if (raw.length > 128000) throw Error("Manifiesto demasiado grande.");
  const base = name.slice(0, -13);
  const local = new Map(
    [...files].filter(([k]) => k.startsWith(base)).map(([k, v]) => [k.slice(base.length), v]),
  );
  return convertTheme(JSON.parse(new TextDecoder().decode(raw)), local);
}
