const { FiltersEngine, NetworkFilter, Request } = require("@ghostery/adblocker");
const { readFile } = require("node:fs/promises");
const { createHash } = require("node:crypto");
const path = require("node:path");
const { isTracker } = require("./browser.cjs");
const { siteOrigin } = require("./permissions.cjs");
const MAX_LIST_BYTES = 3_000_000;
function compileRules(text) {
  const engine = FiltersEngine.parse(text, {
    loadCosmeticFilters: true,
    loadCSPFilters: false,
    enableHtmlFiltering: false,
    loadExtendedSelectors: false,
  });
  return {
    ruleCount: engine.getFilters().networkFilters.length,
    cosmeticCSS(url, tokens = {}) {
      const request = Request.fromRawDetails({ url, type: "main_frame" });
      const safe = (name) =>
        Array.isArray(tokens[name])
          ? tokens[name].filter((v) => typeof v === "string" && v.length < 512).slice(0, 4000)
          : [];
      return engine.getCosmeticsFilters({
        url,
        hostname: request.hostname,
        domain: request.domain,
        classes: safe("classes"),
        ids: safe("ids"),
        hrefs: [],
        getBaseRules: true,
        getInjectionRules: false,
        getExtendedRules: false,
      }).styles;
    },
    blocks(url, sourceUrl, type = "other") {
      return engine.match(Request.fromRawDetails({ url, sourceUrl, type })).match;
    },
  };
}
async function loadBundledBlocker(directory = path.join(__dirname, "../assets/filters")) {
  const lists = [];
  for (const [name, manifest] of [
    ["easyprivacy", "manifest"],
    ["easylist", "manifest-easylist"],
  ]) {
    const bytes = await readFile(path.join(directory, `${name}.txt`));
    const metadata = JSON.parse(await readFile(path.join(directory, `${manifest}.json`), "utf8"));
    if (
      bytes.length > MAX_LIST_BYTES ||
      createHash("sha256").update(bytes).digest("hex") !== metadata.sha256
    )
      throw new Error("La lista de filtros no supera la comprobación de integridad.");
    // Check a bounded sample without constructing two additional full engines.
    let valid = 0;
    for (const match of bytes.toString("utf8").matchAll(/^\|\|[a-z0-9.-]+\^\r?$/gm)) {
      if (NetworkFilter.parse(match[0].trim()) && ++valid === 1000) break;
    }
    if (valid < 1000) throw Error("La lista de filtros está incompleta.");
    lists.push({ bytes, metadata });
  }
  const matcher = compileRules(lists.map((l) => l.bytes.toString("utf8")).join("\n"));
  return {
    ...matcher,
    status: {
      mode: "easyprivacy",
      name: "EasyList + EasyPrivacy",
      adBlocking: true,
      cosmetic: "CSS del documento principal",
      version: lists.map((l) => l.metadata.version).join(" / "),
      ruleCount: matcher.ruleCount,
      lists: lists.map((l) => l.metadata),
    },
  };
}
function fallbackBlocker() {
  return {
    blocks: isTracker,
    status: { mode: "fallback", name: "Lista básica de respaldo", ruleCount: 8 },
  };
}
function cleanExceptions(value) {
  return Array.isArray(value)
    ? [
        ...new Set(
          value.filter((origin) => typeof origin === "string" && siteOrigin(origin) === origin),
        ),
      ]
    : [];
}
function shouldBlock({ blocker, url, sourceUrl, topUrl, type, enabled, excepted, minimal }) {
  if (minimal && ["script", "image", "media", "font"].includes(type)) return true;
  return enabled && !excepted && blocker.blocks(url, sourceUrl || topUrl, type);
}
module.exports = {
  MAX_LIST_BYTES,
  compileRules,
  loadBundledBlocker,
  fallbackBlocker,
  cleanExceptions,
  shouldBlock,
};
