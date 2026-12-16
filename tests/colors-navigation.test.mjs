import test from "node:test";
import assert from "node:assert/strict";
import { contrast, readableText, ensureContrast } from "../core/colors.mjs";
import {
  NAVIGATION_LAYOUTS,
  navigationLayout,
  suspendableTabs,
} from "../core/navigation-layouts.mjs";
import { cleanSettings } from "../core/browser.cjs";
import { appearanceVariables } from "../core/appearance.mjs";

test("text and accent colors retain readable contrast even with pale custom foregrounds", () => {
  for (const background of [
    "#ffffff",
    "#faf0ec",
    "#11131b",
    "#19251f",
    "#8b5cf6",
    "#777777",
    "#0000ff",
    "#ffff00",
  ])
    for (const foreground of ["#ffffff", "#eeeeee", "#000000", "#8b5cf6", "#c4afff"]) {
      assert.ok(
        contrast(ensureContrast(foreground, background), background) >= 4.5,
        `${foreground} on ${background}`,
      );
      assert.ok(contrast(readableText(background), background) >= 4.5);
    }
});
test("all navigation layouts roundtrip through both profile settings and export validation", () => {
  for (const layout of NAVIGATION_LAYOUTS) {
    const input = navigationLayout(layout.id),
      output = cleanSettings(input);
    for (const [key, value] of Object.entries(input))
      assert.deepEqual(output[key], value, `${layout.id}.${key}`);
    assert.equal(output.wallpaper, "none");
  }
  assert.throws(() => navigationLayout("invalid"));
  assert.equal(
    cleanSettings({ toolbarPresentation: "<script>", reduceEffects: "yes" }).toolbarPresentation,
    "standard",
  );
  assert.equal(cleanSettings({ reduceEffects: true }).reduceEffects, true);
  assert.equal(
    appearanceVariables(
      cleanSettings({ reduceEffects: true, surfaceStyles: { page: { mode: "solid", blur: 32 } } }),
    )["--user-page-blur"],
    "0px",
  );
});
test("bulk memory optimization excludes active, private, pinned, loading, audible, suspended and split pages", () => {
  const base = { url: "https://example.org" };
  const state = {
    activeId: "active",
    splitIds: ["split"],
    tabs: [
      { ...base, id: "eligible" },
      { ...base, id: "active" },
      { ...base, id: "split" },
      { ...base, id: "private", private: true },
      { ...base, id: "pin", pinned: true },
      { ...base, id: "audio", audible: true },
      { ...base, id: "loading", loading: true },
      { ...base, id: "suspended", suspended: true },
      { id: "home", url: "bruma://inicio" },
    ],
  };
  assert.deepEqual(
    suspendableTabs(state).map((t) => t.id),
    ["eligible"],
  );
});
