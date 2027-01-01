// Constrained mobile adapter for declarative reading styles and static domain blockers.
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
    style.sites.length > (style.type === "block" ? 128 : 12) ||
    !style.sites.every(
      (host) =>
        typeof host === "string" &&
        host.length <= 253 &&
        host
          .split(".")
          .every((label) => label.length <= 63 && !label.startsWith("-") && !label.endsWith("-")) &&
        /^(?:[a-z0-9-]+\.)+[a-z]{2,63}$/i.test(host),
    )
  )
    throw Error("Selecciona solo sitios HTTPS concretos.");
  if (style.type === "script") {
    if (typeof style.script !== "string" || !style.script.trim() || style.script.length > 32000)
      throw Error("Script vacío o mayor de 32 KB.");
    return {
      name: style.name.trim(),
      sites: [...new Set(style.sites.map((h) => h.toLowerCase()))],
      type: "script",
      script: style.script,
      early: style.early === true,
      ...(style.disabled === true ? { disabled: true } : {}),
    };
  }
  return {
    name: style.name.trim(),
    sites: [...new Set(style.sites.map((h) => h.toLowerCase()))],
    ...(style.type === "block" ? { type: "block" } : { css: review(style.css) }),
    ...(style.disabled === true ? { disabled: true } : {}),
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
        !/^([a-z0-9_-]+\/)*[a-z0-9_.-]+\.(json|css|js|png|jpg|txt)$/i.test(name) ||
        /^meta-inf\//i.test(name) ||
        originalSize > 128000 ||
        (total += originalSize) > 500000
      )
        throw Error("Paquete incompatible.");
      seen.add(name.toLowerCase());
      return true;
    },
  });
  const roots = Object.keys(files).filter((path) => /^(?:[\w-]+\/)?manifest\.json$/.test(path));
  if (roots.length !== 1) throw Error("Se necesita un manifiesto único.");
  const base = roots[0].slice(0, -13);
  const read = (key, ext) => {
    if (typeof key !== "string" || !key.endsWith(ext) || !Object.hasOwn(files, base + key))
      throw Error("Falta un archivo del paquete.");
    return new TextDecoder("utf-8", { fatal: true }).decode(files[base + key]);
  };
  const m = JSON.parse(read("manifest.json", ".json"));
  const allow = (object, keys) =>
    object && typeof object === "object" && Object.keys(object).every((k) => keys.includes(k));
  const shared = [
    "manifest_version",
    "name",
    "description",
    "version",
    "author",
    "icons",
    "browser_specific_settings",
    "default_locale",
  ];
  if (![2, 3].includes(m.manifest_version)) throw Error("Se requiere Manifest V2 o V3.");
  let name = m.name;
  if (
    typeof name === "string" &&
    /^__MSG_[\w-]+__$/.test(name) &&
    /^[\w-]{2,20}$/.test(m.default_locale)
  ) {
    const messages = JSON.parse(read("_locales/" + m.default_locale + "/messages.json", ".json"));
    name = messages[name.slice(6, -2)]?.message;
  }
  if (m.declarative_net_request) {
    const resources = m.declarative_net_request.rule_resources;
    if (
      m.manifest_version !== 3 ||
      !allow(m, [...shared, "declarative_net_request", "permissions"]) ||
      !Array.isArray(m.permissions) ||
      m.permissions.length !== 1 ||
      m.permissions[0] !== "declarativeNetRequest" ||
      !Array.isArray(resources) ||
      !resources.length ||
      resources.length > 8
    )
      throw Error("Se admiten filtros estáticos sin permisos adicionales.");
    const sites = [];
    for (const resource of resources) {
      if (resource.enabled !== true) throw Error("Solo se aceptan listas activas.");
      const rules = JSON.parse(read(resource.path, ".json"));
      if (!Array.isArray(rules) || rules.length > 128) throw Error("Lista no válida.");
      for (const rule of rules) {
        if (
          !allow(rule, ["id", "priority", "action", "condition"]) ||
          rule.action?.type !== "block" ||
          !allow(rule.action, ["type"]) ||
          !allow(rule.condition, ["requestDomains"]) ||
          !Array.isArray(rule.condition.requestDomains) ||
          rule.condition.requestDomains.length > 128
        )
          throw Error(
            "Solo se admite bloquear subrecursos por dominio, sin excepciones ni redirecciones.",
          );
        sites.push(...rule.condition.requestDomains);
      }
    }
    return validateStyle({ name, sites: [...new Set(sites)], type: "block" });
  }
  if (
    !allow(m, [...shared, "content_scripts"]) ||
    !Array.isArray(m.content_scripts) ||
    m.content_scripts.length !== 1
  )
    throw Error("Usa un bloque de contenido o un filtro de dominios, sin permisos extra.");
  const c = m.content_scripts[0];
  if (c?.js) {
    if (
      !allow(c, ["matches", "js", "run_at", "world", "all_frames"]) ||
      !Array.isArray(c.matches) ||
      !Array.isArray(c.js) ||
      c.js.length > 8 ||
      (c.world !== undefined && c.world !== "ISOLATED") ||
      (c.all_frames !== undefined && c.all_frames !== false) ||
      ![undefined, "document_start", "document_idle", "document_end"].includes(c.run_at)
    )
      throw Error("Se admiten scripts aislados sin CSS ni permisos adicionales.");
    const script = c.js.map((key) => read(key, ".js")).join("\n;\n");
    if (/\b(?:chrome|browser)\s*\./.test(script))
      throw Error("Este script necesita APIs de extensión que WebView no ofrece.");
    return validateStyle({
      name,
      type: "script",
      early: c.run_at === "document_start",
      script,
      sites: c.matches.map((p) => /^https:\/\/([^/]+)\/\*$/.exec(p)?.[1]),
    });
  }
  if (
    !allow(c, ["matches", "css", "run_at"]) ||
    !Array.isArray(c.matches) ||
    !Array.isArray(c.css) ||
    c.css.length > 8
  )
    throw Error("Solo CSS, sin scripts ni permisos.");
  return validateStyle({
    name,
    sites: c.matches.map((pattern) => /^https:\/\/([^/]+)\/\*$/.exec(pattern)?.[1]),
    css: c.css.map((key) => read(key, ".css")).join("\n"),
  });
}
export function stylesFor(id, settings, locked, includeDisabled = false) {
  if (locked || settings.freeSoftwareOnly || !id) return [];
  try {
    return JSON.parse(localStorage.getItem("siam-reading-" + id) || "[]")
      .slice(0, 4)
      .map(validateStyle)
      .filter((s) => includeDisabled || !s.disabled);
  } catch {
    return [];
  }
}
