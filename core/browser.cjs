const {
  DEFAULT_PERSONALIZATION,
  cleanPersonalization,
  cleanEngines,
} = require("./personalization.mjs");
const TRACKERS = [
  "doubleclick.net",
  "google-analytics.com",
  "googletagmanager.com",
  "connect.facebook.net",
  "facebook.com/tr",
  "analytics.tiktok.com",
  "hotjar.com",
  "clarity.ms",
];
const SEARCH_ENGINES = Object.freeze(require("./search-engines.json"));
const { cleanSetup, freeSoftwareSettings } = require("./setup.mjs");
const DEFAULT_SETTINGS = {
  ...DEFAULT_PERSONALIZATION,
  theme: "paper",
  searchEngine: "duckduckgo",
  mode: "balanced",
  blockTrackers: true,
  cleanLinks: true,
  privacySignal: false,
  blockPings: false,
  assistantEnabled: false,
  model: "llama3.2",
  compact: false,
  restoreTabs: false,
  historyDays: 0,
  ...cleanSetup(),
};
function navigationTarget(input, searchEngine = "duckduckgo", customSearchEngines = []) {
  const value = String(input || "")
    .trim()
    .slice(0, 8192);
  if (!value || value === "bruma://inicio") return "bruma://inicio";
  if (/^[a-z][a-z\d+.-]*:/i.test(value) && !/^[\w.-]+:\d+(\/|$)/.test(value)) {
    const url = new URL(value);
    if (!["https:", "http:"].includes(url.protocol) || url.username || url.password)
      throw new Error("Solo se permiten direcciones HTTP y HTTPS sin credenciales.");
    return url.href;
  }
  if (
    !/\s/.test(value) &&
    (/^[\w-]+(\.[\w-]+)+(\b|\/)/.test(value) || /^localhost(?::\d+)?(?:\/|$)/.test(value))
  ) {
    return navigationTarget(
      `${/^localhost/.test(value) ? "http" : "https"}://${value}`,
      searchEngine,
      customSearchEngines,
    );
  }
  const alias = /^([a-z0-9]{1,12})\s+(.+)$/is.exec(value);
  const engines = cleanEngines(customSearchEngines);
  const keyword = alias && engines.find((e) => e.keyword === alias[1].toLowerCase());
  if (keyword) return keyword.url.replace("{searchTerms}", encodeURIComponent(alias[2]));
  const custom = engines.find((e) => e.id === searchEngine);
  if (custom) return custom.url.replace("{searchTerms}", encodeURIComponent(value));
  const engine = Object.hasOwn(SEARCH_ENGINES, searchEngine)
    ? SEARCH_ENGINES[searchEngine]
    : SEARCH_ENGINES.duckduckgo;
  return engine.url + encodeURIComponent(value);
}
function isTracker(input) {
  try {
    const url = new URL(input);
    return TRACKERS.some((entry) => {
      const [host, path] = entry.split("/");
      return (
        (url.hostname === host || url.hostname.endsWith(`.${host}`)) &&
        (!path || url.pathname.startsWith(`/${path}`))
      );
    });
  } catch {
    return false;
  }
}
function cleanSettings(input = {}) {
  const personalization = cleanPersonalization(input);
  return freeSoftwareSettings({
    ...cleanSetup(input),
    ...personalization,
    theme: ["paper", "dusk", "forest", "sand"].includes(input.theme)
      ? input.theme
      : DEFAULT_SETTINGS.theme,
    searchEngine:
      Object.hasOwn(SEARCH_ENGINES, input.searchEngine) ||
      personalization.customSearchEngines.some((e) => e.id === input.searchEngine)
        ? input.searchEngine
        : "duckduckgo",
    mode: ["balanced", "minimal"].includes(input.mode) ? input.mode : DEFAULT_SETTINGS.mode,
    blockTrackers: input.blockTrackers !== false,
    cleanLinks: input.cleanLinks !== false,
    privacySignal: input.privacySignal === true,
    blockPings: input.blockPings === true,
    assistantEnabled: input.assistantEnabled === true,
    model:
      typeof input.model === "string" && /^[a-zA-Z0-9_.:/-]{1,100}$/.test(input.model)
        ? input.model
        : DEFAULT_SETTINGS.model,
    compact: input.compact === true,
    restoreTabs: input.restoreTabs === true,
    historyDays: [0, 1, 7, 30, 90].includes(input.historyDays) ? input.historyDays : 0,
  });
}
module.exports = {
  SEARCH_ENGINES,
  DEFAULT_SETTINGS,
  navigationTarget,
  isTracker,
  cleanSettings,
};
