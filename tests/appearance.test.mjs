import test from "node:test";
import assert from "node:assert/strict";
import {
  SURFACES,
  appearanceVariables,
  surfaceMode,
  surfaceAttributes,
  shareSurface,
} from "../core/appearance.mjs";
import { cleanPersonalization, cleanThemeMod } from "../core/personalization.mjs";
import { LAYOUT_PRESETS } from "../core/workbench.mjs";

test("both editions start without wallpaper or custom surface backgrounds", () => {
  for (const edition of ["standard", "gamer"]) {
    const p = cleanPersonalization({ edition });
    assert.equal(p.wallpaper, "none");
    assert.equal(p.wallpaperImage, "");
    assert.deepEqual(p.surfaceStyles, {});
    for (const key of Object.keys(SURFACES)) assert.equal(surfaceMode(p, key), "theme");
  }
  for (const preset of LAYOUT_PRESETS)
    assert.equal(cleanPersonalization(preset.settings).wallpaper, "none");
});

test("shared backgrounds inherit across surfaces while explicit zone overrides remain independent", () => {
  const global = { mode: "gradient", color: "#102030", secondary: "#405060", blur: 8 };
  const p = cleanPersonalization({
    surfaceStyles: { global, sidebar: { mode: "solid", color: "#112233" } },
  });
  assert.equal(surfaceMode(p, "page"), "inherit");
  assert.equal(surfaceMode(p, "chrome"), "inherit");
  assert.equal(surfaceMode(p, "sidebar"), "solid");
  assert.equal(appearanceVariables(p)["--user-page-background"], "transparent");
  assert.equal(appearanceVariables(p)["--user-sidebar-background"], "#112233");
  assert.equal(surfaceAttributes(p)["data-surface-menu"], "inherit");
  const shared = cleanPersonalization({ surfaceStyles: shareSurface(p, global) });
  for (const key of Object.keys(SURFACES).filter((k) => k !== "global"))
    assert.equal(surfaceMode(shared, key), "inherit");
  assert.equal(shared.surfaceStyles.sidebar.color, "#112233");
  assert.equal(appearanceVariables(shared)["--user-global-blur"], "8px");
});

test("surface effects are bounded, reject remote images and preserve zero values in theme exports", () => {
  const p = cleanPersonalization({
    frameWidth: 900,
    surfaceStyles: {
      page: {
        mode: "image",
        image: "https://example.org/wallpaper.png",
        blur: 900,
        opacity: -1,
        tint: 900,
        position: "center; color:red",
        fit: "url(x)",
      },
      menu: { mode: "solid", color: "red; url(x)", blur: -10, opacity: 0, tint: 0 },
      global: { mode: "inherit" },
    },
  });
  assert.equal(surfaceMode(p, "page"), "theme");
  assert.equal(p.surfaceStyles.page.image, "");
  assert.equal(p.surfaceStyles.page.blur, 32);
  assert.equal(p.surfaceStyles.page.opacity, 0);
  assert.equal(p.surfaceStyles.page.tint, 90);
  assert.equal(p.surfaceStyles.page.position, "center");
  assert.equal(p.surfaceStyles.page.fit, "cover");
  assert.equal(p.surfaceStyles.global.mode, "theme");
  assert.equal(p.frameWidth, 16);
  assert.equal(appearanceVariables(p)["--user-menu-opacity"], 0);
  assert.equal(appearanceVariables(p)["--user-menu-tint"], 0);
  assert.equal(appearanceVariables(p)["--user-menu-blur"], "0px");
  assert.deepEqual(
    cleanThemeMod({
      format: "siam-theme",
      version: 1,
      appearance: { surfaceStyles: p.surfaceStyles },
    }).surfaceStyles,
    p.surfaceStyles,
  );
});

test("island and toolbar images stay independent when restoring a profile", () => {
  const gif = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==";
  const p = cleanPersonalization({
    islandFinish: "paper",
    islandTypeface: "mono",
    iconWeight: "bold",
    surfaceStyles: {
      island: { mode: "image", image: gif },
      chrome: { mode: "solid", color: "#24242d" },
    },
  });
  assert.equal(p.surfaceStyles.island.image, gif);
  assert.equal(p.surfaceStyles.chrome.color, "#24242d");
  assert.equal(p.islandFinish, "paper");
  assert.equal(p.islandTypeface, "mono");
  assert.equal(p.iconWeight, "bold");
  const invalid = cleanPersonalization({
    islandFinish: "invalid",
    islandTypeface: "invalid",
    iconWeight: "invalid",
    surfaceStyles: { island: { mode: "image", image: "https://example.org/pixel.gif" } },
  });
  assert.equal(invalid.islandFinish, "ink");
  assert.equal(invalid.islandTypeface, "inherit");
  assert.equal(invalid.iconWeight, "regular");
  assert.equal(invalid.surfaceStyles.island.image, "");
});
