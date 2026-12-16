const fs = require("node:fs/promises");
const path = require("node:path");
const crypto = require("node:crypto");
const ID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
function identityPath(base, id) {
  if (!ID.test(id || "")) throw Error("Identidad inválida.");
  return path.join(base, "identities", id);
}
async function readIdentity(base, id) {
  const directory = identityPath(base, id);
  const [root, real] = await Promise.all([fs.realpath(base), fs.realpath(directory)]);
  if (!real.startsWith(root + path.sep))
    throw Error("La identidad está fuera del directorio de perfiles.");
  const info = JSON.parse(await fs.readFile(path.join(directory, "identity.json"), "utf8"));
  if (
    info.id !== id ||
    typeof info.name !== "string" ||
    !info.name.trim() ||
    info.name.length > 80 ||
    !["paper", "dusk", "forest", "sand"].includes(info.theme)
  )
    throw Error("Metadatos de identidad inválidos.");
  return { id, name: info.name, theme: info.theme };
}
async function listIdentities(base) {
  const list = [{ id: "default", name: "Principal", theme: "dusk" }];
  let entries;
  try {
    entries = await fs.readdir(path.join(base, "identities"), { withFileTypes: true });
  } catch (e) {
    if (e.code === "ENOENT") return list;
    throw e;
  }
  for (const entry of entries) {
    if (ID.test(entry.name)) list.push(await readIdentity(base, entry.name));
  }
  return list;
}
async function createIdentity(base, input) {
  const name = typeof input?.name === "string" ? input.name.trim() : "";
  if (!name || name.length > 80 || /[\x00-\x1f\x7f]/.test(name))
    throw Error("Nombre de espacio inválido (1–80 caracteres).");
  if (!["paper", "dusk", "forest", "sand"].includes(input?.theme)) throw Error("Tema inválido.");
  const info = { id: crypto.randomUUID(), name, theme: input.theme };
  const directory = identityPath(base, info.id);
  await fs.mkdir(path.join(base, "identities"), { recursive: true, mode: 0o700 });
  const [root, container] = await Promise.all([
    fs.realpath(base),
    fs.realpath(path.join(base, "identities")),
  ]);
  if (!container.startsWith(root + path.sep))
    throw Error("Directorio de identidades fuera del perfil.");
  await fs.mkdir(directory, { recursive: true, mode: 0o700 });
  await fs.writeFile(path.join(directory, "identity.json"), JSON.stringify(info), {
    flag: "wx",
    mode: 0o600,
  });
  if (input.settings) {
    const { cleanSettings } = require("./browser.cjs");
    const { MOD_KEYS } = require("./personalization.mjs");
    const appearance = Object.fromEntries(
      MOD_KEYS.filter((k) => Object.hasOwn(input.settings, k)).map((k) => [k, input.settings[k]]),
    );
    await fs.writeFile(
      path.join(directory, "preferences.json"),
      JSON.stringify({ version: 2, settings: cleanSettings({ ...appearance, theme: info.theme }) }),
      { flag: "wx", mode: 0o600 },
    );
  }
  return info;
}
function splitBounds(bounds, count = 2) {
  if (count > 2) {
    const gap = 8,
      columns = 2,
      rows = 2,
      w = Math.max(1, Math.floor((bounds.width - gap) / 2)),
      h = Math.max(1, Math.floor((bounds.height - gap) / 2)),
      top = Math.min(32, Math.max(0, h - 1));
    return Array.from({ length: Math.min(4, count) }, (_, i) => ({
      x: bounds.x + (i % columns) * (w + gap),
      y: bounds.y + Math.floor(i / columns) * (h + gap) + top,
      width: i % 2 ? Math.max(1, bounds.width - w - gap) : w,
      height: Math.max(1, h - top),
    }));
  }

  const gap = 8,
    top = Math.min(32, Math.max(0, bounds.height - 1));
  const available = Math.max(2, bounds.width - gap);
  const left = Math.floor(available / 2);
  return [
    { x: bounds.x, y: bounds.y + top, width: left, height: Math.max(1, bounds.height - top) },
    {
      x: bounds.x + left + gap,
      y: bounds.y + top,
      width: available - left,
      height: Math.max(1, bounds.height - top),
    },
  ];
}
module.exports = { identityPath, readIdentity, listIdentities, createIdentity, splitBounds };
