import { test } from "node:test";
import assert from "node:assert/strict";
import { zipSync } from "fflate";
import { inspectStyle, validateStyle } from "../core/mobile-styles.mjs";
test("Mobile content scripts require isolated exact HTTPS origins", async () => {
  const load = (extra = {}, code = 'document.body.title="Hello"', manifest = {}) =>
    inspectStyle(
      zipSync({
        "manifest.json": Buffer.from(
          JSON.stringify({
            name: "Reader",
            manifest_version: 3,
            version: "1",
            content_scripts: [{ matches: ["https://example.org/*"], js: ["page.js"], ...extra }],
            ...manifest,
          }),
        ),
        "page.js": Buffer.from(code),
      }),
    );
  const allowed = await load({ run_at: "document_start" });
  assert.equal(allowed.early, true);
  assert.deepEqual(allowed.sites, ["example.org"]);
  assert.deepEqual(validateStyle(allowed), allowed);
  for (const bad of [
    { world: "MAIN" },
    { all_frames: true },
    { matches: ["<all_urls>"] },
    { matches: ["https://*.org/*"] },
    { matches: ["http://example.org/*"] },
    { js: ["../page.js"] },
    { matches: ["https://example.org:8080/*"] },
  ])
    await assert.rejects(load(bad));
  await assert.rejects(load({}, "chrome.tabs.query()"));
  await assert.rejects(load({}, "a".repeat(32001)));
  await assert.rejects(load({}, "1", { permissions: ["storage"] }));
});
import { runtime } from "../core/runtime.mjs";
import { cleanSettings } from "../core/browser.cjs";
test("Orbit layout and Rust counters stay bounded", () => {
  const r = runtime();
  assert.equal(r.pulse_span(1, 2, 1), 1);
  assert.equal(r.pulse_span(4, 3, 0), 4);
  assert.equal(r.focus_remaining(1, 5), 1);
  assert.equal(r.focus_remaining(NaN, 123), 123);
  assert.equal(r.focus_remaining(-132, 99), 0);
  assert.equal(
    r.habit_run([98, 99, 100, 54, 101].reduce((a, d) => r.habit_record(a, 100, d), 0)),
    3,
  );
  const cfg = cleanSettings({
    homePulse: ["timer", "week", "timer"],
    pulseTiles: { timer: { ink: "url(bad)", skin: "paper", span: 3, radius: 100 }, bogus: {} },
  });
  assert.deepEqual(cfg.homePulse, ["timer", "week"]);
  assert.deepEqual(cfg.pulseTiles, { timer: { skin: "paper", span: 3, radius: 22 } });
});
