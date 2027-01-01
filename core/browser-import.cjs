const fs = require("node:fs/promises"),
  path = require("node:path"),
  os = require("node:os"),
  crypto = require("node:crypto");
const { DatabaseSync } = require("node:sqlite");
const { webURL } = require("./profile.cjs");
const { parsePasswordCSV } = require("./vault.cjs");
function bookmarkTree(tree, source) {
  const rows = [];
  let visits = 0;
  function walk(node, folder, depth) {
    if (++visits > 15000 || depth > 20 || !node || typeof node !== "object") return;
    const url = webURL(node.url);
    if (url && rows.length < 5000)
      rows.push({
        kind: "bookmark",
        source,
        title: String(node.name || node.title || new URL(url).hostname).slice(0, 200),
        url,
        folder: folder.slice(0, 80),
      });
    for (const n of Array.isArray(node.children) ? node.children : [])
      walk(n, node.name ? `${folder}/${node.name}`.replace(/^\//, "") : folder, depth + 1);
  }
  for (const root of Object.values(tree.roots || {})) walk(root, source, 0);
  return rows;
}
async function scopedFile(profile, name) {
  const root = await fs.realpath(profile.directory),
    file = await fs.realpath(path.join(root, name));
  if (!file.startsWith(root + path.sep)) throw Error("Archivo fuera del perfil");
  return file;
}
async function profileRows(profile, types) {
  const rows = [],
    errors = [];
  if (profile.kind === "chromium" && types.includes("bookmark"))
    try {
      const file = await scopedFile(profile, "Bookmarks");
      if ((await fs.stat(file)).size > 10000000) throw Error();
      rows.push(...bookmarkTree(JSON.parse(await fs.readFile(file, "utf8")), profile.label));
    } catch {
      errors.push(`${profile.label}: marcadores no disponibles`);
    }
  if (types.includes("history") || (profile.kind === "firefox" && types.includes("bookmark"))) {
    let db;
    try {
      const file = await scopedFile(
        profile,
        profile.kind === "firefox" ? "places.sqlite" : "History",
      );
      if ((await fs.stat(file)).size > 2000000000) throw Error();
      db = new DatabaseSync(file, { readOnly: true });
      db.exec("PRAGMA trusted_schema=OFF; PRAGMA query_only=ON;");
      if (types.includes("history")) {
        const list =
          profile.kind === "firefox"
            ? db
                .prepare(
                  "SELECT url,title,last_visit_date AS stamp FROM moz_places WHERE last_visit_date IS NOT NULL ORDER BY last_visit_date DESC LIMIT 2000",
                )
                .all()
            : db
                .prepare(
                  "SELECT url,title,last_visit_time / 1000 - 11644473600000 AS stamp FROM urls ORDER BY last_visit_time DESC LIMIT 2000",
                )
                .all();
        for (const r of list) {
          const url = webURL(r.url),
            visitedAt = profile.kind === "firefox" ? r.stamp / 1000 : r.stamp;
          if (url && Number.isFinite(visitedAt) && visitedAt > 0 && visitedAt <= Date.now())
            rows.push({
              kind: "history",
              source: profile.label,
              url,
              title: String(r.title || new URL(url).hostname).slice(0, 200),
              visitedAt,
            });
        }
      }
      if (profile.kind === "firefox" && types.includes("bookmark"))
        for (const r of db
          .prepare(
            "SELECT p.url,b.title FROM moz_bookmarks b JOIN moz_places p ON p.id=b.fk WHERE b.type=1 LIMIT 5000",
          )
          .all()) {
          const url = webURL(r.url);
          if (url)
            rows.push({
              kind: "bookmark",
              source: profile.label,
              url,
              title: String(r.title || new URL(url).hostname).slice(0, 200),
              folder: profile.label.slice(0, 80),
            });
        }
    } catch {
      errors.push(
        `${profile.label}: cierra el navegador de origen si su base de datos está bloqueada`,
      );
    } finally {
      db?.close();
    }
  }
  return { rows, errors };
}
function browserRoots({
  home = os.homedir(),
  platform = process.platform,
  env = process.env,
} = {}) {
  const local = env.LOCALAPPDATA || path.join(home, "AppData", "Local"),
    roaming = env.APPDATA || path.join(home, "AppData", "Roaming"),
    config = env.XDG_CONFIG_HOME || path.join(home, ".config");
  if (platform === "win32")
    return [
      ["Chrome", path.join(local, "Google", "Chrome", "User Data"), "chromium"],
      ["Edge", path.join(local, "Microsoft", "Edge", "User Data"), "chromium"],
      ["Brave", path.join(local, "BraveSoftware", "Brave-Browser", "User Data"), "chromium"],
      ["Vivaldi", path.join(local, "Vivaldi", "User Data"), "chromium"],
      ["Opera", path.join(roaming, "Opera Software", "Opera Stable"), "chromium"],
      ["Opera GX", path.join(roaming, "Opera Software", "Opera GX Stable"), "chromium"],
      ["Chromium", path.join(local, "Chromium", "User Data"), "chromium"],
      ["Firefox", path.join(roaming, "Mozilla", "Firefox", "Profiles"), "firefox"],
    ];
  if (platform === "darwin") {
    const root = path.join(home, "Library", "Application Support");
    return [
      ["Chrome", path.join(root, "Google", "Chrome"), "chromium"],
      ["Edge", path.join(root, "Microsoft Edge"), "chromium"],
      ["Brave", path.join(root, "BraveSoftware", "Brave-Browser"), "chromium"],
      ["Vivaldi", path.join(root, "Vivaldi"), "chromium"],
      ["Opera", path.join(root, "com.operasoftware.Opera"), "chromium"],
      ["Firefox", path.join(root, "Firefox", "Profiles"), "firefox"],
    ];
  }
  return [
    ["Chrome", path.join(config, "google-chrome"), "chromium"],
    ["Chromium", path.join(config, "chromium"), "chromium"],
    ["Edge", path.join(config, "microsoft-edge"), "chromium"],
    ["Brave", path.join(config, "BraveSoftware", "Brave-Browser"), "chromium"],
    ["Vivaldi", path.join(config, "vivaldi"), "chromium"],
    ["Opera", path.join(config, "opera"), "chromium"],
    ["Firefox", path.join(home, ".mozilla", "firefox"), "firefox"],
  ];
}
function createBrowserImporter({ roots = browserRoots() } = {}) {
  const extensionSources = new Map();
  const profiles = new Map(),
    pending = new Map();
  const publicRows = (rows) => rows.map(({ password, record, ...r }) => r);
  return {
    async discover(extra) {
      const list = extra
        ? [...roots, [extra.label || "Carpeta elegida", extra.directory, extra.kind]]
        : roots;
      for (const [browser, root, kind] of list) {
        try {
          const realRoot = await fs.realpath(root);
          const dirs = await fs.readdir(root, { withFileTypes: true });
          const candidates =
            kind === "firefox"
              ? dirs.filter((d) => d.isDirectory()).map((d) => d.name)
              : dirs
                  .filter((d) => d.isDirectory() && /^(Default|Profile \d+)$/.test(d.name))
                  .map((d) => d.name);
          if (kind === "chromium")
            try {
              await fs.access(path.join(root, "Bookmarks"));
              candidates.unshift("");
            } catch {}
          for (const name of candidates.slice(0, 30)) {
            const directory = await fs.realpath(path.join(root, name));
            if (directory !== realRoot && !directory.startsWith(realRoot + path.sep)) continue;
            if (kind === "firefox")
              try {
                await fs.access(path.join(directory, "places.sqlite"));
              } catch {
                continue;
              }
            if ([...profiles.values()].some((p) => p.directory === directory)) continue;
            const id = crypto.randomUUID();
            profiles.set(id, { id, directory, kind, label: `${browser} · ${name || "Principal"}` });
          }
        } catch {}
      }
      return [...profiles.values()].map(({ directory, ...p }) => p);
    },
    async extensionCandidates() {
      extensionSources.clear();
      const result = [];
      for (const profile of [...profiles.values()]
        .filter((p) => p.kind === "chromium")
        .slice(0, 30)) {
        try {
          const directory = await fs.realpath(path.join(profile.directory, "Extensions"));
          if (directory !== path.join(profile.directory, "Extensions")) continue;
          const ids = (await fs.readdir(directory, { withFileTypes: true })).filter(
            (entry) => entry.isDirectory() && /^[a-p]{32}$/.test(entry.name),
          );
          for (const entry of ids.slice(0, 40)) {
            if (result.length >= 100) return result;
            const parent = path.join(directory, entry.name);
            const versions = (await fs.readdir(parent, { withFileTypes: true })).filter(
              (v) => v.isDirectory() && /^\d+(?:\.\d+){0,3}(?:_\d+)?$/.test(v.name),
            );
            versions.sort((a, b) => b.name.localeCompare(a.name, "en", { numeric: true }));
            const version = versions[0]?.name;
            if (!version) continue;
            const selected = path.join(parent, version);
            try {
              if ((await fs.realpath(selected)) !== selected) continue;
              const manifestPath = path.join(selected, "manifest.json");
              const stat = await fs.lstat(manifestPath);
              if (!stat.isFile() || stat.size > 128000) continue;
              const manifest = JSON.parse(await fs.readFile(manifestPath, "utf8"));
              if (
                manifest.manifest_version !== 3 ||
                typeof manifest.name !== "string" ||
                !Array.isArray(manifest.content_scripts)
              )
                continue;
              const id = crypto.randomUUID();
              extensionSources.set(id, selected);
              result.push({
                id,
                name: (/^__MSG_/.test(manifest.name) ? entry.name : manifest.name).slice(0, 100),
                profile: profile.label,
                version,
              });
            } catch {}
          }
        } catch {}
      }
      return result;
    },
    async extensionDirectory(id) {
      const selected = extensionSources.get(id);
      if (!selected || (await fs.realpath(selected)) !== selected)
        throw Error("La extensión cambió. Vuelve a buscar.");
      return selected;
    },
    async preview(input = {}) {
      for (const [id, p] of pending) if (p.expires < Date.now()) pending.delete(id);
      const rows = [],
        errors = [];
      const types = Array.isArray(input.types)
        ? input.types.filter((t) => ["bookmark", "history"].includes(t))
        : [];
      for (const id of [...new Set(input.profiles || [])].slice(0, 30)) {
        const p = profiles.get(id);
        if (!p) throw Error("Perfil de origen no válido");
        const result = await profileRows(p, types);
        rows.push(...result.rows);
        errors.push(...result.errors);
      }
      for (const file of (Array.isArray(input.passwordFiles) ? input.passwordFiles : []).slice(
        0,
        10,
      )) {
        const source = String(file.profile || "CSV importado").slice(0, 60);
        const result = parsePasswordCSV(file.csv, source);
        for (const r of result.records)
          rows.push({
            kind: "password",
            source,
            title: r.name,
            url: r.origin,
            username: r.username,
            record: r,
          });
      }
      if (rows.length > 15000)
        throw Error("Importa menos perfiles a la vez (máximo 15.000 elementos)");
      for (const r of rows) r.id = crypto.randomUUID();
      const ticket = crypto.randomUUID();
      pending.set(ticket, { rows, expires: Date.now() + 600000 });
      return { ticket, rows: publicRows(rows), errors };
    },
    selection(ticket, ids) {
      const p = pending.get(ticket);
      if (!p || p.expires < Date.now()) {
        pending.delete(ticket);
        throw Error("La revisión expiró; vuelve a cargar los perfiles");
      }
      if (!Array.isArray(ids) || ids.length > 15000) throw Error("Selección no válida");
      const chosen = new Set(ids);
      const rows = p.rows.filter((r) => chosen.has(r.id));
      if (rows.length !== chosen.size)
        throw Error("La selección contiene elementos ajenos a esta revisión");
      return rows;
    },
    consume(ticket) {
      pending.delete(ticket);
    },
    cancel(ticket) {
      pending.delete(ticket);
    },
    close() {
      pending.clear();
      profiles.clear();
    },
  };
}
module.exports = { createBrowserImporter, browserRoots, bookmarkTree, profileRows };
