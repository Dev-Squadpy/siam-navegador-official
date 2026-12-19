import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanExperience, notchOptions } from "../core/experience.mjs";
const read = (s) => cleanExperience(s, () => "", []);
test("Notch settings stay local, bounded and opt-in", () => {
  const a = read({
    notchWidgets: ["media", "media", "arbitrary", "power"],
    notchDesktop: "true",
    notchContent: "html",
    notchSize: "99vh",
  });
  assert.deepEqual(a.notchWidgets, ["media", "power"]);
  assert.equal(a.notchDesktop, false);
  assert.equal(a.notchContent, "live");
  assert.equal(a.notchSize, "normal");
  assert.deepEqual(read({}).notchWidgets, Object.keys(notchOptions));
  assert.deepEqual(read({ notchWidgets: [] }).notchWidgets, []);
});
test("Notch styling survives sanitization", () => {
  const options = {
    notchSize: "mini",
    notchShape: "edge",
    notchContent: "picture",
    notchWidgets: ["network"],
    notchHover: true,
  };
  const settings = read(read(options));
  for (const k in options) assert.deepEqual(settings[k], options[k]);
});

import { activeCards, shelfFiles } from "../core/island-manager.mjs";
test("Siamese Mode survives settings and filters private activities", () => {
  assert.equal(read(read({ notchShape: "siamese" })).notchShape, "siamese");
  const cards = activeCards(
    [
      { kind: "media" },
      { kind: "download", motionKey: "progressing" },
      { kind: "focus", remaining: 18 },
      { kind: "media", private: true },
      { kind: "download", motionKey: "confirming" },
    ],
    () => true,
  );
  assert.deepEqual(
    cards.map((c) => c.motionKey || c.kind),
    ["confirming", "focus", "progressing", "media"],
  );
  assert.equal(activeCards(cards, () => false).length, 0);
});
test("temporary shelf rejects duplicate and oversized files", () => {
  let a = { name: "a", size: 1 };
  assert.deepEqual(shelfFiles([], [a, a, { name: "b", size: 32000000 }]), [a]);
});
