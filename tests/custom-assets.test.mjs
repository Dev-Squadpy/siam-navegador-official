import test from "node:test";
import assert from "node:assert/strict";
import {
  cleanFont,
  cleanImage,
  cleanPersonalization,
  cleanThemeMod,
} from "../core/personalization.mjs";
test("local assets reject remote URLs, scripts and mismatched signatures", () => {
  assert.equal(cleanImage("https://example.com/cursor.png"), "");
  assert.equal(cleanImage("data:image/svg+xml;base64,PHN2Zz4="), "");
  assert.equal(cleanFont("data:font/woff2;base64,YmFk"), "");
  const gif = "data:image/gif;base64," + Buffer.from("GIF89a").toString("base64");
  assert.equal(cleanImage(gif), gif);
  const font = "data:font/woff2;base64," + Buffer.from("wOF2test").toString("base64");
  const appearance = { customFont: font, customCursor: gif, customAppIcon: gif };
  assert.equal(cleanPersonalization(appearance).customFont, font);
  assert.deepEqual(cleanThemeMod({ format: "siam-theme", version: 1, appearance }), appearance);
  assert.equal(cleanFont("data:font/woff2;base64," + "A".repeat(1400000)), "");
});
