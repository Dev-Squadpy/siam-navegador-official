// Constrained mobile adapter for declarative reader styles only.
const props =
  /^(?:color|background-color|font-size|font-weight|font-family|line-height|letter-spacing|word-spacing|text-align|text-decoration|max-width|margin(?:-(?:left|right|top|bottom))?|padding(?:-(?:left|right|top|bottom))?)$/i;
function review(css) {
  if (typeof css !== "string" || css.length > 12000) throw Error("Estilo demasiado grande.");
  let rest = css.replace(/\/\*[\s\S]*?\*\//g, "").trim(),
    out = "";
  while (rest) {
    const match = /^([a-z0-9_.,# >-]{1,160})\{([^{}]{1,1000})\}/i.exec(rest);
    if (!match || !match[1].trim()) throw Error("Solo se admiten reglas de lectura simples.");
    const rules = match[2]
      .split(";")
      .filter((s) => s.trim())
      .map((rule) => {
        const [key, value, ...extra] = rule.split(":").map((s) => s.trim());
        if (
          extra.length ||
          !props.test(key) ||
          !value ||
          !/^[a-z0-9., #%_-]{1,100}(?:!important)?$/i.test(value)
        )
          throw Error("Estilo no permitido: " + key.slice(0, 40));
        return key + ":" + value;
      });
    if (!rules.length) throw Error("Regla vacía.");
    out += match[1].trim() + "{" + rules.join(";") + "}";
    rest = rest.slice(match[0].length).trim();
  }
  if (!out) throw Error("Estilo vacío.");
  return out;
}
export function validateStyle(style) {
  if (
    typeof style?.name !== "string" ||
    !style.name.trim() ||
    style.name.length > 70 ||
    !Array.isArray(style.sites) ||
    !style.sites.length ||
    style.sites.length > 12 ||
    !style.sites.every(
      (host) =>
        typeof host === "string" &&
        host.length <= 253 &&
        /^(?:[a-z0-9-]+\.)+[a-z]{2,63}$/i.test(host),
    )
  )
    throw Error("Selecciona solo sitios HTTPS concretos.");
  return {
    name: style.name.trim(),
    sites: [...new Set(style.sites.map((h) => h.toLowerCase()))],
    css: review(style.css),
  };
}
export async function inspectStyle(bytes) {
  if (bytes.length > 500000) throw Error("Máximo 500 KB.");
  const { unzipSync } = await import("fflate");
  const seen = new Set();
  let total = 0;
  const files = unzipSync(bytes, {
    filter: ({ name, originalSize }) => {
      if (name.endsWith("/")) return false;
      if (
        seen.size >= 32 ||
        seen.has(name.toLowerCase()) ||
        !/^([a-z0-9_-]+\/)*[a-z0-9_.-]+\.(json|css|png|jpg|txt)$/i.test(name) ||
        /^meta-inf\//i.test(name) ||
        originalSize > 128000 ||
        (total += originalSize) > 500000
      )
        throw Error("Paquete incompatible.");
      seen.add(name.toLowerCase());
      return true;
    },
  });
  const read = (key) => new TextDecoder("utf-8", { fatal: true }).decode(files[key]);
  const m = JSON.parse(read("manifest.json")),
    c = m.content_scripts?.[0];
  if (
    ![2, 3].includes(m.manifest_version) ||
    !Array.isArray(m.content_scripts) ||
    m.content_scripts.length !== 1 ||
    Object.keys(m).some(
      (k) =>
        ![
          "manifest_version",
          "name",
          "description",
          "version",
          "author",
          "icons",
          "content_scripts",
          "browser_specific_settings",
        ].includes(k),
    ) ||
    !c ||
    Object.keys(c).some((k) => !["matches", "css", "run_at"].includes(k)) ||
    !Array.isArray(c.matches) ||
    !Array.isArray(c.css) ||
    c.css.length > 8 ||
    !c.css.every((k) => typeof k === "string" && k.endsWith(".css") && Object.hasOwn(files, k))
  )
    throw Error("Se admite un solo bloque de CSS, sin scripts ni permisos.");
  return validateStyle({
    name: m.name,
    sites: c.matches.map((pattern) => /^https:\/\/([^/]+)\/\*$/.exec(pattern)?.[1]),
    css: c.css.map(read).join("\n"),
  });
}
export function stylesFor(id, settings, locked) {
  if (locked || settings.freeSoftwareOnly || !id) return [];
  try {
    return JSON.parse(localStorage.getItem("siam-reading-" + id) || "[]")
      .slice(0, 4)
      .map(validateStyle);
  } catch {
    return [];
  }
}
