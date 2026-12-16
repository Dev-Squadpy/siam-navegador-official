import test from "node:test";
import assert from "node:assert/strict";
import { zipSync, strToU8 } from "fflate";
import {
  cleanWorkbench,
  cleanSiteCSS,
  resolveTheme,
  WORKBENCH_DEFAULTS,
} from "../core/workbench.mjs";
import { cleanPersonalization, cleanThemeMod } from "../core/personalization.mjs";
import { importThemePackage, unpackTheme, convertTheme } from "../core/theme-import.mjs";

test("workbench validates layout, color, schedule and local-only site styles", () => {
  const p = cleanPersonalization({
    edition: "gamer",
    sidebarPosition: "right",
    tabHeight: 900,
    customAccent: "#ABCDEF",
    customBackground: "url(https://bad)",
    siteStyles: [
      { origin: "https://example.org", css: "p {color:red}" },
      { origin: "https://example.org/path", css: "*{display:none}" },
    ],
    blockedDomains: [
      "ads.example.org",
      "ads.example.org",
      "http://bad.example",
      "bad.example/path",
    ],
  });
  assert.equal(p.edition, "gamer");
  assert.equal(p.tabHeight, 52);
  assert.equal(p.customAccent, "#abcdef");
  assert.equal(p.customBackground, "");
  assert.equal(p.siteStyles.length, 1);
  assert.deepEqual(p.blockedDomains, ["ads.example.org"]);
  for (const css of [
    "@import 'https://bad'",
    "body {background:uRl(https://bad)}",
    'body{background:image-set("https://bad")}',
    "p{color:r\\65 d}",
    "/*x*/p{}",
    "<script>",
  ])
    assert.equal(cleanSiteCSS(css), "");
  assert.equal(
    cleanSiteCSS(".ad { display:none !important; }"),
    ".ad { display:none !important; }",
  );
  for (const key of ["siteStyles", "blockedDomains", "forceDarkPages"])
    assert.throws(() =>
      cleanThemeMod({ format: "siam-theme", version: 1, appearance: { [key]: [] } }),
    );
});
test("theme scheduling handles overnight windows and system changes without modifying saved theme", () => {
  const s = { ...WORKBENCH_DEFAULTS, theme: "forest", themeMode: "schedule" };
  assert.equal(resolveTheme(s, false, 6), "dusk");
  assert.equal(resolveTheme(s, false, 7), "paper");
  assert.equal(resolveTheme(s, false, 19), "dusk");
  assert.equal(resolveTheme({ ...s, dayStart: 20, nightStart: 5 }, false, 23), "paper");
  assert.equal(resolveTheme({ ...s, dayStart: 20, nightStart: 5 }, false, 12), "dusk");
  assert.equal(resolveTheme({ ...s, themeMode: "system" }, true), "dusk");
  assert.equal(resolveTheme({ ...s, themeMode: "manual" }), "forest");
});
test("Chrome/Firefox theme archives convert colors and validated raster resources without code", () => {
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jGZkAAAAASUVORK5CYII=",
    "base64",
  );
  const manifest = {
    name: "Theme",
    theme: {
      colors: {
        frame: [17, 19, 27],
        tab_background_text: [240, 240, 240],
        bookmark_text: [180, 255, 100],
      },
      images: { theme_ntp_background: "bg.png" },
    },
  };
  const zipped = zipSync({
    "theme/manifest.json": strToU8(JSON.stringify(manifest)),
    "theme/bg.png": png,
    "theme/ignored.js": strToU8("throw Error('must not run')"),
  });
  const r = importThemePackage(zipped);
  assert.equal(r.appearance.customBackground, "#11131b");
  assert.equal(r.appearance.wallpaper, "image");
  assert.ok(r.appearance.wallpaperImage.startsWith("data:image/png;base64,"));
  assert.equal(unpackTheme(zipped).has("theme/ignored.js"), false);
  assert.throws(
    () => convertTheme({ ...manifest, background: { service_worker: "x.js" } }),
    /código/,
  );
  assert.throws(() => convertTheme({ ...manifest, permissions: ["tabs"] }), /código/);
  assert.throws(
    () =>
      importThemePackage(
        zipSync({
          "manifest.json": strToU8(
            JSON.stringify({
              ...manifest,
              theme: { images: { theme_ntp_background: "https://bad/bg.png" } },
            }),
          ),
        }),
      ),
    /No hay recursos/,
  );
});
test("GX import maps declared HSL colors and first key/browser effect with explicit limitations", () => {
  const wav = Buffer.from("RIFF0000WAVEfmt ");
  const r = convertTheme(
    {
      name: "GX",
      mod: {
        payload: {
          theme: { dark: { gx_accent: { h: 120, s: 100, l: 50 } } },
          keyboard_sounds: { TYPING_LETTER: ["key.wav"] },
          shaders: { test: { path: "code.txt" } },
          background_music: ["music.mp3"],
        },
      },
    },
    new Map([["key.wav", wav]]),
  );
  assert.equal(r.source, "Opera GX");
  assert.equal(r.appearance.customAccent, "#00ff00");
  assert.equal(r.appearance.soundFiles.key.name, "key.wav");
  assert.ok(r.warnings.some((s) => s.includes("GLSL")));
});
test("archive parser rejects traversal, compressed bombs and oversized input", () => {
  assert.throws(() => unpackTheme(zipSync({ "../manifest.json": strToU8("{}") })), /Rutas/);
  assert.throws(
    () => unpackTheme(zipSync({ "huge.png": new Uint8Array(3100000) })),
    /descomprimido/,
  );
  assert.throws(() => unpackTheme(new Uint8Array(10000001)), /10 MB/);
  assert.throws(() => unpackTheme(strToU8("Cr24")), /CRX/);
});

test("custom search keywords select the intended engine and encode the query", async () => {
  const { navigationTarget } = await import("../core/browser.cjs");
  const engine = {
    id: "custom-wiki",
    name: "Wiki",
    keyword: "wiki",
    url: "https://example.org/?q={searchTerms}",
  };
  assert.equal(
    navigationTarget("wiki a & b", "duckduckgo", [engine]),
    "https://example.org/?q=a%20%26%20b",
  );
  assert.equal(
    navigationTarget("WIKI hello", "duckduckgo", [engine]),
    "https://example.org/?q=hello",
  );
  assert.equal(
    cleanPersonalization({ customSearchEngines: [{ ...engine, keyword: "bad keyword" }] })
      .customSearchEngines.length,
    0,
  );
});

test("favicons reject oversized dimensions and executable/vector formats before native decode", async () => {
  const { boundedIcon } = await import("../core/icons.cjs");
  const png = Buffer.alloc(24);
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]).copy(png);
  png.writeUInt32BE(32, 16);
  png.writeUInt32BE(32, 20);
  assert.equal(boundedIcon(png), true);
  png.writeUInt32BE(50000, 16);
  assert.equal(boundedIcon(png), false);
  assert.equal(boundedIcon(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>')), false);
  assert.equal(boundedIcon(Buffer.alloc(65537)), false);
});
