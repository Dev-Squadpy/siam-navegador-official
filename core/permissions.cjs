const { webURL } = require("./profile.cjs");
const PERMISSIONS = ["camera", "microphone", "geolocation", "notifications"];
function siteOrigin(value) {
  const url = webURL(value);
  return url ? new URL(url).origin : null;
}
function secureOrigin(value) {
  const origin = siteOrigin(value);
  if (!origin) return null;
  const url = new URL(origin);
  return url.protocol === "https:" || ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
    ? origin
    : null;
}
function cleanPermissions(value) {
  const result = Object.create(null);
  if (!value || typeof value !== "object") return result;
  for (const [origin, grants] of Object.entries(value).slice(0, 500)) {
    if (secureOrigin(origin) !== origin || !grants || typeof grants !== "object") continue;
    const allowed = Object.fromEntries(
      PERMISSIONS.filter((p) => grants[p] === true).map((p) => [p, true]),
    );
    if (Object.keys(allowed).length) result[origin] = allowed;
  }
  return result;
}
// Grants are limited to the main frame of the current origin, including during redirects.
function permissionAllowed(grants, topURL, requestingURL, permission, details = {}) {
  const origin = secureOrigin(topURL);
  if (!origin || secureOrigin(requestingURL) !== origin || details.isMainFrame !== true)
    return false;
  if (details.embeddingOrigin && siteOrigin(details.embeddingOrigin) !== origin) return false;
  if (permission !== "media")
    return PERMISSIONS.includes(permission) && grants[origin]?.[permission] === true;
  const types = details.mediaTypes || [details.mediaType];
  return (
    types.length > 0 &&
    types.every((type) =>
      type === "audio"
        ? grants[origin]?.microphone === true
        : type === "video"
          ? grants[origin]?.camera === true
          : false,
    )
  );
}
module.exports = { PERMISSIONS, siteOrigin, secureOrigin, cleanPermissions, permissionAllowed };
