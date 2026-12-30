import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile, rm } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import {
  compileRules,
  loadBundledBlocker,
  cleanExceptions,
  shouldBlock,
  fallbackBlocker,
} from "../core/blocker.cjs";

test("network filters honor domain boundaries, resource types, third parties and allow rules", () => {
  const blocker = compileRules(`
||tracker.test^$third-party
@@||tracker.test/allowed.js$script
||metrics.test^$script,domain=site.test
||images.test^$image
site.test##.advert
`);
  assert.equal(blocker.blocks("https://tracker.test/collect", "https://site.test/", "xhr"), true);
  assert.equal(
    blocker.blocks("https://tracker.test/allowed.js", "https://site.test/", "script"),
    false,
  );
  assert.equal(
    blocker.blocks("https://tracker.test/collect", "https://tracker.test/", "xhr"),
    false,
  );
  assert.equal(
    blocker.blocks("https://tracker.test.evil.test/collect", "https://site.test/", "xhr"),
    false,
  );
  assert.equal(blocker.blocks("https://metrics.test/lib.js", "https://site.test/", "script"), true);
  assert.equal(
    blocker.blocks("https://metrics.test/lib.js", "https://other.test/", "script"),
    false,
  );
  assert.equal(blocker.blocks("https://metrics.test/lib.js", "https://site.test/", "image"), false);
  assert.equal(blocker.blocks("https://images.test/a.png", "https://site.test/", "image"), true);
  assert.equal(blocker.blocks("https://site.test/advert", "https://site.test/", "xhr"), false);
});
test("site exceptions and global opt-out preserve minimal-mode restrictions", () => {
  const input = {
    blocker: compileRules("||tracker.test^"),
    url: "https://tracker.test/a.js",
    sourceUrl: "https://site.test/",
    topUrl: "https://site.test/",
    type: "script",
    enabled: true,
    excepted: false,
    minimal: false,
  };
  assert.equal(shouldBlock(input), true);
  assert.equal(shouldBlock({ ...input, excepted: true }), false);
  assert.equal(shouldBlock({ ...input, enabled: false }), false);
  assert.equal(shouldBlock({ ...input, excepted: true, minimal: true }), true);
  assert.deepEqual(
    cleanExceptions([
      "https://site.test",
      "https://site.test",
      "https://site.test/path",
      "file:///tmp",
      "https://user:pass@site.test",
      null,
    ]),
    ["https://site.test"],
  );
});
test("bundled EasyPrivacy is intact and blocks known trackers without blocking ordinary pages", async () => {
  const blocker = await loadBundledBlocker();
  assert.equal(blocker.status.mode, "easyprivacy");
  assert.ok(blocker.ruleCount > 1000);
  for (const url of [
    "https://www.google-analytics.com/collect",
    "https://static.hotjar.com/c/hotjar-1.js",
  ])
    assert.equal(blocker.blocks(url, "https://example.com/", "script"), true, url);
  for (const url of [
    "https://example.com/",
    "https://example.com/application.js",
    "https://google-analytics.com.evil.example/application.js",
  ])
    assert.equal(blocker.blocks(url, "https://example.com/", "script"), false, url);
});
test("tampered or truncated assets are rejected instead of silently accepted", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "bruma-filter-"));
  try {
    await writeFile(
      path.join(directory, "manifest.json"),
      await readFile("assets/filters/manifest.json"),
    );
    await writeFile(path.join(directory, "easyprivacy.txt"), "||malicious.test^");
    await assert.rejects(loadBundledBlocker(directory), /integridad/);
    assert.equal(fallbackBlocker().status.mode, "fallback");
    assert.equal(fallbackBlocker().blocks("https://www.google-analytics.com/collect"), true);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("EasyList blocks ads and provides CSS hiding with scriptlets excluded", async () => {
  const blocker = await loadBundledBlocker();
  assert.equal(blocker.status.adBlocking, true);
  assert.equal(
    blocker.blocks(
      "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js",
      "https://example.com",
      "script",
    ),
    true,
  );
  const local = compileRules(
    "site.test##.advert\nsite.test##+js(set-constant, test, true)\n##.ad-banner",
  );
  const css = local.cosmeticCSS("https://site.test/", { classes: ["ad-banner"] });
  assert.match(css, /advert/);
  assert.match(css, /ad-banner/);
  assert.doesNotMatch(css, /set-constant|<script|eval\(/);
  assert.doesNotMatch(local.cosmeticCSS("https://other.test/"), /\.advert/);
});

test("packed rules preserve network and cosmetic decisions and recover from corruption", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "siam-packed-"));
  try {
    const original = await loadBundledBlocker(undefined, null, async (bytes, meta) => {
      await writeFile(path.join(dir, "filters.bin"), bytes);
      await writeFile(path.join(dir, "filters.json"), JSON.stringify(meta));
    });
    const packed = await loadBundledBlocker(undefined, dir);
    assert.ok(packed.status.precompiled);
    assert.equal(original.ruleCount, packed.ruleCount);
    for (const url of [
      "https://google-analytics.com/ga.js",
      "https://example.org/test.js",
      "https://doubleclick.net/t",
    ]) {
      assert.equal(
        packed.blocks(url, "https://example.org", "script"),
        original.blocks(url, "https://example.org", "script"),
      );
    }
    const tokens = { classes: ["ad-banner", "sponsor"] };
    assert.equal(
      packed.cosmeticCSS("https://example.org", tokens),
      original.cosmeticCSS("https://example.org", tokens),
    );
    await writeFile(path.join(dir, "filters.bin"), "bad");
    const fallback = await loadBundledBlocker(undefined, dir);
    assert.equal(fallback.status.precompiled, false);
    assert.equal(fallback.ruleCount, original.ruleCount);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
