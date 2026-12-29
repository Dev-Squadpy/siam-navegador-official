import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
test("starting the media service leaves codecs unloaded", () => {
  require("../electron/media.cjs");
  for (const mod of ["../electron/media-convert.cjs", "sharp"])
    assert.equal(require.cache[require.resolve(mod)], undefined);
});
