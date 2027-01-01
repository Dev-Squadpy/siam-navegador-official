const fs = require("node:fs/promises"),
  path = require("node:path"),
  crypto = require("node:crypto");
const { zipSync, unzipSync } = require("fflate");
const SAFE = /\.(js|json|css|html?|png|jpe?g|webp|gif|svg|woff2?|txt|md)$/i;
function extensionManifest(value, files) {
  if (
    value?.manifest_version !== 3 ||
    typeof value.name !== "string" ||
    !value.name.trim() ||
    value.name.length > 100 ||
    typeof value.version !== "string" ||
    !/^\d+(\.\d+){0,3}$/.test(value.version)
  )
    throw Error("Se requiere una extensión Manifest V3 con nombre y versión válidos.");
  const keys = [
    "manifest_version",
    "name",
    "version",
    "description",
    "content_scripts",
    "permissions",
    "icons",
    "short_name",
    "version_name",
    "homepage_url",
    "minimum_chrome_version",
    "default_locale",
    "author",
    "key",
  ];
  if (
    Object.keys(value).some((k) => !keys.includes(k)) ||
    (value.permissions || []).some((p) => p !== "storage")
  )
    throw Error(
      "Solo se admiten scripts/CSS de contenido y storage; sin background, APIs privilegiadas ni permisos adicionales.",
    );
  if (
    !Array.isArray(value.content_scripts) ||
    !value.content_scripts.length ||
    value.content_scripts.length > 16
  )
    throw Error("Se requieren scripts o CSS de contenido.");
  if (
    value.default_locale !== undefined &&
    (typeof value.default_locale !== "string" ||
      !/^[a-zA-Z0-9_-]{2,32}$/.test(value.default_locale) ||
      !files.has("_locales/" + value.default_locale + "/messages.json"))
  )
    throw Error("Falta el idioma declarado.");
  if (
    value.homepage_url !== undefined &&
    (typeof value.homepage_url !== "string" || !/^https:\/\//i.test(value.homepage_url))
  )
    throw Error("Página de extensión no admitida.");
  const matches = [];
  const asset = (p) =>
    typeof p === "string" && !/(^\/|\\|(^|\/)\.\.?($|\/)|:)/.test(p) && files.has(p);
  for (const c of value.content_scripts) {
    if (
      !Array.isArray(c.matches) ||
      !c.matches.length ||
      c.matches.length > 32 ||
      c.matches.some(
        (m) =>
          typeof m !== "string" ||
          (m !== "<all_urls>" &&
            !/^(https?|\*):\/\/(\*|(\*\.)?[a-z0-9.-]+)(:\d+)?\/[^\s\\]*$/i.test(m)),
      ) ||
      c.all_frames ||
      c.match_about_blank ||
      c.match_origin_as_fallback ||
      (c.world && c.world !== "ISOLATED")
    )
      throw Error("Coincidencias de origen o marcos no admitidos.");
    if (
      Object.keys(c).some(
        (k) =>
          !["matches", "js", "css", "run_at", "world", "all_frames", "exclude_matches"].includes(k),
      )
    )
      throw Error("Opción de script no admitida.");
    if (
      ![...(c.js || []), ...(c.css || [])].length ||
      [...(c.js || []), ...(c.css || [])].some((p) => !asset(p))
    )
      throw Error("Faltan recursos declarados.");
    if (c.run_at && !["document_start", "document_end", "document_idle"].includes(c.run_at))
      throw Error("Momento de ejecución no válido.");
    matches.push(...c.matches);
  }
  if (value.icons && Object.values(value.icons).some((p) => !asset(p)))
    throw Error("Iconos no válidos.");
  return {
    name: value.name,
    version: value.version,
    permissions: value.permissions || [],
    origins: [...new Set(matches)],
  };
}
async function readExtension(directory) {
  const files = new Map(),
    names = new Set();
  let total = 0;
  async function visit(dir, prefix = "", depth = 0) {
    if (depth > 6) throw Error("Carpeta demasiado anidada.");
    for (const e of (await fs.readdir(dir, { withFileTypes: true })).sort((a, b) =>
      a.name.localeCompare(b.name),
    )) {
      if ([".DS_Store", "Thumbs.db"].includes(e.name)) continue;
      const name = prefix + e.name,
        key = name.toLowerCase();
      if (e.isSymbolicLink() || names.has(key) || /[\\:\x00-\x1f]/.test(e.name))
        throw Error("No se admiten enlaces simbólicos ni rutas ambiguas.");
      names.add(key);
      if (e.isDirectory()) {
        await visit(path.join(dir, e.name), name + "/", depth + 1);
        continue;
      }
      if (
        !e.isFile() ||
        (!SAFE.test(name) && !/(^|\/)(LICENSE|NOTICE|README)$/i.test(name)) ||
        files.size >= 256
      )
        throw Error("Tipo o cantidad de archivos no admitidos.");
      const file = path.join(dir, e.name),
        stat = await fs.stat(file);
      if (stat.size > 2000000 || total + stat.size > 8000000)
        throw Error("Extensión demasiado grande (máximo 8 MB).");
      const bytes = await fs.readFile(file);
      total += bytes.length;
      if (bytes.length > 2000000 || total > 8000000) throw Error("Extensión demasiado grande.");
      files.set(name, bytes);
    }
  }
  await visit(directory);
  return reviewFiles(files);
}
async function readPackage(file) {
  if (!/\.(zip|xpi)$/i.test(file) || (await fs.stat(file)).size > 8000000)
    throw Error("Elige un ZIP o XPI de hasta 8 MB.");
  const bytes = await fs.readFile(file);
  if (bytes.length > 8000000 || bytes.readUInt32LE(0) !== 0x04034b50)
    throw Error("Paquete ZIP no válido.");
  let total = 0;
  const names = new Set();
  const entries = unzipSync(bytes, {
    filter: ({ name, originalSize }) => {
      if (name.endsWith("/")) return false;
      const parts = name.split("/"),
        k = name.toLowerCase();
      if (k.startsWith("meta-inf/"))
        throw Error("Usa el código fuente desempaquetado del editor. Siam no verifica firmas XPI.");
      if (
        names.has(k) ||
        names.size >= 256 ||
        parts.length > 7 ||
        parts.some(
          (s) =>
            !s ||
            s === "." ||
            s === ".." ||
            /[. ]$/.test(s) ||
            /[\\:\x00-\x1f]/.test(s) ||
            /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(s),
        ) ||
        (!SAFE.test(name) && !/(^|\/)(LICENSE|NOTICE|README)$/i.test(name)) ||
        originalSize > 2000000 ||
        (total += originalSize) > 8000000
      )
        throw Error("Paquete incompatible o demasiado grande.");
      names.add(k);
      return true;
    },
  });
  // Match the directory walk order used on the next launch, independent of ZIP entry order.
  const files = new Map(
    Object.entries(entries)
      .sort(([a], [b]) => {
        const x = a.split("/"),
          y = b.split("/");
        for (let i = 0; i < Math.min(x.length, y.length); i++) {
          const order = x[i].localeCompare(y[i]);
          if (order) return order;
        }
        return x.length - y.length;
      })
      .map(([name, data]) => [name, Buffer.from(data)]),
  );
  for (const name of files.keys()) {
    const parts = name.toLowerCase().split("/");
    while (parts.length > 1) {
      parts.pop();
      if (names.has(parts.join("/"))) throw Error("Directorio incompatible.");
    }
  }
  if (files.size !== names.size || [...files.values()].reduce((n, x) => n + x.length, 0) !== total)
    throw Error("Paquete incompleto.");
  if (!files.has("manifest.json")) {
    const prefix = [...files.keys()][0]?.split("/")[0] + "/";
    if (
      files.has(prefix + "manifest.json") &&
      [...files.keys()].every((k) => k.startsWith(prefix))
    ) {
      const unwrapped = new Map([...files].map(([name, b]) => [name.slice(prefix.length), b]));
      if ([...unwrapped.keys()].some((k) => /^meta-inf\//i.test(k)))
        throw Error("No se admiten firmas XPI sin verificar.");
      return reviewFiles(unwrapped);
    }
  }
  return reviewFiles(files);
}
function reviewFiles(files) {
  const manifest = files.get("manifest.json");
  if (!manifest || manifest.length > 128000)
    throw Error("Falta manifest.json o es demasiado grande.");
  const parsed = JSON.parse(manifest.toString("utf8"));
  // Firefox's Gecko metadata is not a runtime permission. Normalize only portable content extensions.
  if (
    parsed?.browser_specific_settings?.gecko &&
    Object.keys(parsed.browser_specific_settings).length === 1
  ) {
    delete parsed.browser_specific_settings;
    if (
      parsed.manifest_version === 2 &&
      Array.isArray(parsed.content_scripts) &&
      parsed.content_scripts.every((c) => !c.js)
    )
      parsed.manifest_version = 3;
    files.set("manifest.json", Buffer.from(JSON.stringify(parsed)));
  }
  // Only descriptive metadata and the store update endpoint are removed.
  // Local extensions never contact an auto-updater or receive extra privileges.
  if (Object.hasOwn(parsed, "update_url")) {
    if (typeof parsed.update_url !== "string" || !/^https:\/\//i.test(parsed.update_url))
      throw Error("Servicio de actualización no válido.");
    delete parsed.update_url;
    files.set("manifest.json", Buffer.from(JSON.stringify(parsed)));
  }
  const metadata = extensionManifest(parsed, files);
  const key = /^__MSG_([a-z_0-9]+)__$/i.exec(metadata.name);
  if (key && parsed.default_locale) {
    const messages = JSON.parse(
      files.get("_locales/" + parsed.default_locale + "/messages.json").toString("utf8"),
    );
    const label = messages[key[1]]?.message;
    if (typeof label === "string" && label.trim()) metadata.name = label.trim().slice(0, 100);
  }
  const digest = crypto
    .createHash("sha256")
    .update(
      JSON.stringify(
        [...files].map(([name, b]) => [name, crypto.createHash("sha256").update(b).digest("hex")]),
      ),
    )
    .digest("hex");
  return { files, metadata, digest };
}
function createExtensions({ root, getSession, pickDirectory, now = Date.now }) {
  let entries = [],
    restricted = false,
    revision = 0,
    installing = null,
    pending = null,
    error = "",
    readable = true;
  const registry = path.join(root, "registry.json"),
    folder = (id) => path.join(root, id);
  const write = async (list) => {
    await fs.mkdir(root, { recursive: true, mode: 0o700 });
    await fs.writeFile(
      registry + ".tmp",
      JSON.stringify({ version: 1, entries: list.map(({ runtimeId, status, ...e }) => e) }),
      { mode: 0o600 },
    );
    await fs.rename(registry + ".tmp", registry);
  };
  return {
    async load() {
      try {
        const raw = await fs.readFile(registry, "utf8");
        if (raw.length > 128000) throw Error();
        const value = JSON.parse(raw);
        if (
          value.version !== 1 ||
          !Array.isArray(value.entries) ||
          value.entries.length > 4 ||
          value.entries.some(
            (e) => !/^[a-f0-9-]{36}$/.test(e.id) || !/^[a-f0-9]{64}$/.test(e.digest),
          )
        )
          throw Error();
        entries = value.entries;
        for (const entry of entries) {
          try {
            const checked = await readExtension(folder(entry.id));
            if (checked.digest !== entry.digest) throw Error();
            if (restricted) {
              entry.status = "blocked";
              continue;
            }
            const ext = await getSession().extensions.loadExtension(folder(entry.id), {
              allowFileAccess: false,
            });
            entry.runtimeId = ext.id;
            entry.status = "enabled";
          } catch {
            entry.status = "blocked";
          }
        }
      } catch (e) {
        if (e.code !== "ENOENT") {
          readable = false;
          error = "No se pudo leer el inventario; no se cargarán nuevas extensiones.";
        }
      }
    },
    async restrict(value) {
      revision++;
      restricted = value === true;
      pending = null;
      // An in-flight native load must finish before we unload and reload pages.
      // This also covers the disk write immediately after loadExtension.
      if (installing) await installing;
      for (const entry of entries) {
        if (entry.runtimeId) getSession().extensions.removeExtension(entry.runtimeId);
        delete entry.runtimeId;
        entry.status = "blocked";
      }
      // Re-read the registry and check every file before enabling code again.
      await this.load();
    },
    list: () => ({
      entries: entries.map((e) => ({
        id: e.id,
        name: e.name,
        version: e.version,
        origins: e.origins,
        digest: e.digest,
        status: e.status || "blocked",
      })),
      error,
    }),
    async prepare(directory) {
      if (restricted) throw Error("Extensiones bloqueadas por Solo software libre.");
      if (!readable) throw Error(error);
      if (entries.length >= 4) throw Error("Máximo cuatro extensiones locales.");
      const selected = directory ?? (await pickDirectory());
      if (!selected) return null;
      const real = await fs.realpath(selected);
      const checked = (await fs.stat(real)).isDirectory()
        ? await readExtension(real)
        : await readPackage(real);
      if (restricted) throw Error("Extensiones bloqueadas por Solo software libre.");
      pending = { ...checked, revision, ticket: crypto.randomUUID(), expires: now() + 60000 };
      return { ticket: pending.ticket, ...checked.metadata, digest: checked.digest };
    },
    async install(ticket) {
      if (restricted) throw Error("Extensiones bloqueadas por Solo software libre.");
      if (!pending || pending.ticket !== ticket || pending.expires <= now())
        throw Error("La revisión expiró.");
      const checked = pending;
      pending = null;
      let finished;
      installing = new Promise((resolve) => {
        finished = resolve;
      });
      const id = crypto.randomUUID(),
        dir = folder(id);
      let runtimeId;
      try {
        for (const [name, bytes] of checked.files) {
          const target = path.join(dir, name);
          await fs.mkdir(path.dirname(target), { recursive: true, mode: 0o700 });
          await fs.writeFile(target, bytes, { mode: 0o600 });
        }
        if (restricted || checked.revision !== revision)
          throw Error("La política de software cambió; revisa la extensión de nuevo.");
        const ext = await getSession().extensions.loadExtension(dir, { allowFileAccess: false });
        runtimeId = ext.id;
        if (restricted || checked.revision !== revision)
          throw Error("La política de software cambió; instalación cancelada.");
        const entry = {
          id,
          ...checked.metadata,
          digest: checked.digest,
          runtimeId,
          status: "enabled",
        };
        await write([...entries, entry]);
        entries.push(entry);
        return id;
      } catch (e) {
        if (runtimeId) getSession().extensions.removeExtension(runtimeId);
        await fs.rm(dir, { recursive: true, force: true });
        throw e;
      } finally {
        finished();
        installing = null;
      }
    },
    async remove(id) {
      const entry = entries.find((e) => e.id === id);
      if (!entry) throw Error("Extensión desconocida.");
      const next = entries.filter((e) => e.id !== id);
      await write(next);
      entries = next;
      if (entry.runtimeId) getSession().extensions.removeExtension(entry.runtimeId);
      await fs.rm(folder(id), { recursive: true, force: true });
    },
    async export(id) {
      const entry = entries.find((e) => e.id === id);
      if (!entry) throw Error("Extensión desconocida.");
      const checked = await readExtension(folder(id));
      if (checked.digest !== entry.digest) throw Error("Los archivos cambiaron; no se exportarán.");
      return zipSync(Object.fromEntries(checked.files));
    },
  };
}
module.exports = { createExtensions, readExtension, readPackage, extensionManifest };
