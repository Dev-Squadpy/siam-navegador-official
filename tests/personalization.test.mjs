import test from "node:test";
import assert from "node:assert/strict";
import {
  cleanPersonalization,
  cleanThemeMod,
  DEFAULT_PERSONALIZATION,
} from "../core/personalization.mjs";
import { cleanSettings, navigationTarget } from "../core/browser.cjs";
import { cleanProfile } from "../core/profile.cjs";
import { managedSettings, parsePolicy } from "../core/policy.cjs";

test("removing bundled links persists per profile and only accepts known links", () => {
  const settings = cleanSettings({
    hiddenDefaultLinks: ["https://github.com", "https://github.com", "javascript:alert(1)", null],
  });
  assert.deepEqual(settings.hiddenDefaultLinks, ["https://github.com"]);
  assert.deepEqual(cleanProfile({ settings }).settings.hiddenDefaultLinks, ["https://github.com"]);
  assert.deepEqual(cleanSettings({ hiddenDefaultLinks: [] }).hiddenDefaultLinks, []);
});

test("legacy profiles receive personalization defaults without changing privacy or existing settings", () => {
  const old = cleanProfile({ settings: { theme: "forest", mode: "minimal", historyDays: 0 } });
  assert.equal(old.settings.wallpaper, "none");
  assert.equal(old.settings.theme, "forest");
  assert.equal(old.settings.mode, "minimal");
  assert.equal(old.settings.assistantEnabled, false);
  assert.equal(old.settings.restoreTabs, false);
  const current = cleanSettings({
    ...old.settings,
    accent: "rose",
    tabLayout: "vertical",
    soundVolume: 900,
    sidebar: ["chatgpt", "unknown", "chatgpt"],
  });
  assert.equal(current.soundVolume, 50);
  assert.deepEqual(current.sidebar, ["chatgpt"]);
  assert.equal(current.tabLayout, "vertical");
});
test("wallpapers reject SVG, remote URLs, CSS injection, fake signatures and excessive data", () => {
  for (const value of [
    "https://example.com/image.png",
    "file:///etc/passwd",
    "data:image/svg+xml;base64,PHN2Zz4=",
    "data:image/png;base64,PHNjcmlwdD4=",
    'data:image/png;base64,AAAA");color:red;',
    "data:image/png;base64," + "A".repeat(2800000),
  ])
    assert.equal(cleanPersonalization({ wallpaperImage: value }).wallpaperImage, "");
  const png =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jGZkAAAAASUVORK5CYII=";
  assert.equal(cleanPersonalization({ wallpaperImage: png }).wallpaperImage, png);
});
test("custom engines encode queries and cannot navigate to privileged schemes or use credentials", () => {
  const engine = { id: "custom-docs", name: "Docs", url: "https://example.org/?q={searchTerms}" };
  const settings = cleanSettings({ customSearchEngines: [engine], searchEngine: engine.id });
  assert.equal(settings.searchEngine, engine.id);
  assert.equal(
    navigationTarget("a & b", engine.id, settings.customSearchEngines),
    "https://example.org/?q=a%20%26%20b",
  );
  assert.equal(
    navigationTarget("https://example.com", engine.id, [engine]),
    "https://example.com/",
  );
  for (const url of [
    "javascript:{searchTerms}",
    "file:///{searchTerms}",
    "http://example.com/{searchTerms}",
    "https://user:pass@example.com/{searchTerms}",
    "https://example.com",
    "https://example.com/{searchTerms}/{searchTerms}",
  ])
    assert.deepEqual(
      cleanPersonalization({ customSearchEngines: [{ ...engine, url }] }).customSearchEngines,
      [],
    );
  assert.equal(cleanSettings({ searchEngine: "custom-missing" }).searchEngine, "duckduckgo");
});
test("theme mods cannot change security settings, execute code or add navigation destinations", () => {
  for (const key of [
    "assistantEnabled",
    "blockTrackers",
    "customSearchEngines",
    "sidebar",
    "permissions",
    "script",
    "css",
    "__proto__",
  ]) {
    const appearance = Object.fromEntries([[key, "payload"]]);
    assert.throws(
      () => cleanThemeMod({ format: "siam-theme", version: 1, appearance }),
      /Solo se admite/,
    );
  }
  assert.deepEqual(
    cleanThemeMod({
      format: "siam-theme",
      version: 1,
      appearance: { theme: "forest", accent: "violet", animations: false },
    }),
    { theme: "forest", accent: "violet", animations: false },
  );
  assert.throws(() => cleanThemeMod({ format: "opera-gx", version: 1, appearance: {} }));
  const policy = parsePolicy({ version: 1, settings: { theme: "paper", blockTrackers: true } });
  assert.throws(
    () => managedSettings(policy, cleanSettings(), { theme: "forest" }),
    /administrado/,
  );
});
test("shortcut mappings must be complete, unique and bounded to single letters", () => {
  const base = DEFAULT_PERSONALIZATION.shortcuts;
  for (const shortcuts of [
    { ...base, address: "t" },
    { ...base, address: "Enter" },
    { address: "q" },
    { ...base, newTab: "<script>" },
  ])
    assert.deepEqual(cleanPersonalization({ shortcuts }).shortcuts, base);
  assert.equal(cleanPersonalization({ shortcuts: { ...base, newTab: "n" } }).shortcuts.newTab, "n");
});

test("local sound effects survive profile and theme roundtrips with per-event switches", () => {
  const data = "data:audio/wav;base64," + Buffer.from("RIFF0000WAVEfmt ").toString("base64");
  const input = {
    soundMode: "individual",
    soundEvents: { key: false },
    soundFiles: { key: { data, name: "keys.wav" } },
  };
  const settings = cleanProfile({ settings: input }).settings;
  assert.equal(settings.soundMode, "individual");
  assert.equal(settings.soundEvents.key, false);
  assert.equal(settings.soundEvents.notification, true);
  assert.equal(settings.soundFiles.key.data, data);
  assert.deepEqual(
    cleanThemeMod({ format: "siam-theme", version: 1, appearance: input }),
    cleanThemeMod({
      format: "siam-theme",
      version: 1,
      appearance: JSON.parse(JSON.stringify(input)),
    }),
  );
});
test("sound imports reject remote URLs, fake signatures, unknown events and oversized payloads", () => {
  for (const data of [
    "https://example.org/sound.wav",
    "file:///tmp/sound.wav",
    "data:audio/wav;base64,AAAA",
    "data:audio/ogg;base64," + "A".repeat(350000),
  ]) {
    assert.deepEqual(
      cleanPersonalization({ soundFiles: { group: { data, name: "bad" } } }).soundFiles,
      {},
    );
  }
  assert.deepEqual(
    cleanPersonalization({
      soundFiles: { unknown: { data: "data:audio/wav;base64,UklGRjAwMDBXQVZF" } },
    }).soundFiles,
    {},
  );
  assert.equal(cleanPersonalization({ soundMode: "invalid" }).soundMode, "group");
});
