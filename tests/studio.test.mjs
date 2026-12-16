import test from "node:test";
import assert from "node:assert/strict";
import { shaderError, SHADERS, cleanStudio, THEME_PACKS } from "../core/studio.mjs";
import {
  cleanThemeMod,
  cleanPersonalization,
  MOD_KEYS,
  DEFAULT_PERSONALIZATION,
} from "../core/personalization.mjs";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
test("GLSL accepts color programs but rejects unbounded execution, textures, directives and excessive source", () => {
  for (const source of Object.values(SHADERS)) assert.equal(shaderError(source), "");
  for (const source of [
    "vec3 color(vec2 uv,float t){while(true){}}",
    "vec3 color(vec2 uv,float t){for(;;){}}",
    "#define A 1\nvec3 color(){}",
    "uniform sampler2D data;vec3 color(){}",
    "void main(){}",
    "a".repeat(8193),
  ])
    assert.ok(shaderError(source));
  assert.equal(
    cleanPersonalization({ shaderSource: "while(true){}" }).shaderSource,
    SHADERS.nebula,
  );
  assert.throws(() =>
    cleanThemeMod({
      format: "siam-theme",
      version: 1,
      appearance: { shaderSource: "while(true){}" },
    }),
  );
});
test("theme packs use bounded color/audio/brand preferences and do not export local file metadata", () => {
  for (const pack of THEME_PACKS) {
    const clean = cleanStudio({ ...pack, brandVariant: pack.id });
    assert.equal(clean.brandVariant, pack.id);
    assert.equal(clean.shaderSource, pack.shaderSource);
  }
  assert.equal(
    cleanStudio({
      shaderSpeed: Infinity,
      musicVolume: 900,
      musicTrack: "https://evil.example/audio",
    }).musicVolume,
    50,
  );
  assert.equal(cleanStudio({ musicTrack: "https://evil.example/audio" }).musicTrack, "nebula");
  assert.equal(MOD_KEYS.includes("musicName"), false);
});
test("opaque shader frame embeds only the exact CSP hash-authorized static runtime", async () => {
  const html = await readFile("public/shader-frame.html", "utf8");
  const script = await readFile("public/shader-frame.js", "utf8");
  const css = await readFile("public/shader-frame.css", "utf8");
  for (const value of [script, css])
    assert.ok(html.includes(`sha256-${createHash("sha256").update(value).digest("base64")}`));
  assert.ok(html.includes("connect-src 'none'"));
  assert.ok(html.includes(`<script>${script}</script>`));
  assert.equal(html.includes("unsafe-inline"), false);
});

test("new native profiles export a valid shader even before the first settings change", () => {
  assert.equal(shaderError(DEFAULT_PERSONALIZATION.shaderSource), "");
  assert.doesNotThrow(() =>
    cleanThemeMod({
      format: "siam-theme",
      version: 1,
      appearance: { shaderSource: DEFAULT_PERSONALIZATION.shaderSource },
    }),
  );
});
