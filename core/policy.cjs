const { siteOrigin } = require("./permissions.cjs");
const { cleanSettings } = require("./browser.cjs");
const LOCKABLE = [
  "theme",
  "searchEngine",
  "mode",
  "blockTrackers",
  "assistantEnabled",
  "restoreTabs",
  "historyDays",
];
function parsePolicy(value) {
  if (!value || typeof value !== "object" || Array.isArray(value) || value.version !== 1)
    throw Error("Política administrada inválida.");
  if (
    Object.keys(value).some(
      (k) => !["version", "allowedOrigins", "settings", "downloads", "features"].includes(k),
    )
  )
    throw Error("Campo de política desconocido.");
  const allowedOrigins = value.allowedOrigins;
  if (
    allowedOrigins !== undefined &&
    (!Array.isArray(allowedOrigins) ||
      allowedOrigins.some((o) => typeof o !== "string" || siteOrigin(o) !== o))
  )
    throw Error("Orígenes de política inválidos.");
  if (value.settings !== undefined && (!value.settings || typeof value.settings !== "object"))
    throw Error("Ajustes de política inválidos.");
  const settings = value.settings || {};
  if (typeof settings !== "object" || Array.isArray(settings))
    throw Error("Ajustes de política inválidos.");
  const clean = cleanSettings(settings);
  for (const k of Object.keys(settings))
    if (!LOCKABLE.includes(k) || clean[k] !== settings[k])
      throw Error("Ajuste administrado inválido.");
  if (value.downloads !== undefined && typeof value.downloads !== "boolean")
    throw Error("Política de descargas inválida.");
  const features = value.features || {};
  if (
    typeof features !== "object" ||
    Array.isArray(features) ||
    Object.entries(features).some(
      ([k, v]) =>
        !["sharing", "extensions", "passwords", "agents"].includes(k) || typeof v !== "boolean",
    )
  )
    throw Error("Controles de empresa no válidos.");
  return {
    version: 1,
    features: {
      sharing: features.sharing === true,
      extensions: features.extensions === true,
      passwords: features.passwords === true,
      agents: features.agents === true,
    },
    allowedOrigins,
    settings: { ...settings },
    downloads: value.downloads !== false,
  };
}
function permitsURL(policy, url) {
  if (!policy || policy.allowedOrigins === undefined) return true;
  try {
    const target = new URL(url);
    if (target.protocol === "wss:") target.protocol = "https:";
    if (target.protocol === "ws:") target.protocol = "http:";
    return policy.allowedOrigins.includes(siteOrigin(target.href));
  } catch {
    return false;
  }
}
function managedSettings(policy, current, patch = {}) {
  if (
    policy &&
    Object.keys(patch).some(
      (k) => Object.hasOwn(policy.settings, k) && patch[k] !== policy.settings[k],
    )
  )
    throw Error("Este ajuste está administrado.");
  return cleanSettings({ ...current, ...patch, ...policy?.settings });
}
module.exports = { parsePolicy, permitsURL, managedSettings };
