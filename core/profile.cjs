const { cleanFavicon } = require("./icons.cjs");
const { cleanOrganizer } = require("./organizer.mjs");
const { cleanSettings } = require("./browser.cjs");
const DAY = 86400000;
function webURL(value) {
  try {
    if (typeof value !== "string" || value.length > 8192) return null;
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password
      ? url.href
      : null;
  } catch {
    return null;
  }
}
function folderName(value) {
  return typeof value === "string" ? value.trim().slice(0, 80) : "";
}
function cleanHistory(entries, days, now = Date.now()) {
  if (!days || !Array.isArray(entries)) return [];
  return entries
    .filter(
      (e) =>
        e &&
        webURL(e.url) &&
        typeof e.title === "string" &&
        Number.isFinite(e.visitedAt) &&
        e.visitedAt > now - days * DAY &&
        e.visitedAt <= now,
    )
    .sort((a, b) => b.visitedAt - a.visitedAt)
    .slice(0, 2000)
    .map((e) => ({
      url: webURL(e.url),
      title: e.title.slice(0, 200),
      visitedAt: e.visitedAt,
      ...(cleanFavicon(e.favicon) ? { favicon: cleanFavicon(e.favicon) } : {}),
    }));
}
function rememberVisit(history, tab, days, now = Date.now()) {
  const next = cleanHistory(history, days, now);
  if (tab.private || tab.error || !days || !webURL(tab.url)) return next;
  return [
    {
      url: webURL(tab.url),
      title: String(tab.title).slice(0, 200),
      visitedAt: now,
      ...(cleanFavicon(tab.favicon) ? { favicon: cleanFavicon(tab.favicon) } : {}),
    },
    ...next.filter((e) => e.url !== webURL(tab.url)),
  ].slice(0, 2000);
}
function normalTabs(tabs, enabled) {
  if (!enabled || !Array.isArray(tabs)) return [];
  return tabs
    .filter((t) => t && t.private !== true && webURL(t.url))
    .slice(0, 50)
    .map((t) => ({ url: webURL(t.url) }));
}
function cleanProfile(value = {}) {
  const saved = value && typeof value === "object" ? value : {};
  const settings = cleanSettings(saved.settings || {});
  return {
    version: 2,
    settings,
    organizer: cleanOrganizer(saved.organizer),
    bookmarks: (Array.isArray(saved.bookmarks) ? saved.bookmarks : [])
      .filter((b) => b && typeof b.id === "string" && typeof b.title === "string" && webURL(b.url))
      .slice(0, 5000)
      .map((b) => ({
        id: b.id,
        title: b.title.slice(0, 200),
        url: webURL(b.url),
        folder: folderName(b.folder),
        ...(cleanFavicon(b.favicon) ? { favicon: cleanFavicon(b.favicon) } : {}),
      })),
    history: cleanHistory(saved.history, settings.historyDays),
    savedTabs: normalTabs(saved.savedTabs, settings.restoreTabs),
  };
}
module.exports = { webURL, folderName, cleanHistory, rememberVisit, normalTabs, cleanProfile };
