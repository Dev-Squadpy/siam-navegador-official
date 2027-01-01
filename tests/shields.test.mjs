import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { zipSync } from "fflate";
import { runtime } from "../core/runtime.mjs";
import { cleanLink, privateHeaders } from "../core/shields.mjs";
import { cleanSettings } from "../core/browser.cjs";
import { readPackage } from "../core/extensions.cjs";
import { createVPN } from "../core/vpn.cjs";

test("Rust link cleaning preserves escaped parameters, fragments, login and signed links", () => {
  const url =
    "https://example.com/p?GCLID=x&z=%20&fb%63lid=b&z=+&ref=pass&utm_source=s#hash?fbclid=a";
  assert.equal(cleanLink(url), "https://example.com/p?z=%20&z=+&ref=pass#hash?fbclid=a");
  assert.equal(cleanLink("https://a.org/?utm_campaign=b#c"), "https://a.org/#c");
  for (const key of [
    "sig",
    "X-Amz-Signature",
    "X-Goog-Signature",
    "token",
    "state",
    "code",
    "bad%zz",
  ]) {
    const signed = "https://a.org/?gclid=s&" + key + "=x";
    assert.equal(cleanLink(signed), signed);
  }
  assert.equal(cleanLink("bruma://inicio"), "bruma://inicio");
  assert.equal(cleanSettings({ cleanLinks: false }).cleanLinks, false);
  assert.equal(cleanSettings({ privacySignal: "yes" }).privacySignal, false);
  const headers = { Accept: "application/json", "sec-gpc": "0" };
  assert.equal(privateHeaders(headers, false), headers);
  assert.deepEqual(privateHeaders(headers, true), { Accept: "application/json", "Sec-GPC": "1" });
  assert.equal(headers["sec-gpc"], "0");
});
test("calendar tiles use leap years, date boundaries and month lengths", () => {
  const r = runtime();
  assert.equal(r.calendar_progress(2024, 2, 29, 720, 0), 500);
  assert.equal(r.calendar_progress(2024, 2, 29, 0, 1), 965);
  assert.equal(r.calendar_progress(2024, 7, 2, 0, 2), 500);
  assert.equal(r.calendar_progress(2023, 2, 29, 0, 1), -1);
  assert.equal(r.calendar_progress(2026, 12, 31, 1439, 2), 999);
});
test("WARP handshake is bounded and requires a verified route", async () => {
  let count = 0;
  const vpn = createVPN({
    find: async () => "fixture",
    exec: async (b, args) => (args[0] === "status" && ++count > 2 ? "Connected" : "Connecting"),
    delay: async () => {},
    trace: async () => "warp=on\n",
  });
  assert.equal((await vpn.command("connect", true)).status, "connected");
  assert.equal(count, 3);
  let attempts = 0;
  const waiting = createVPN({
    find: async () => "fixture",
    exec: async () => "Connecting",
    delay: async () => {
      attempts++;
    },
    trace: async () => assert.fail(),
  });
  assert.equal((await waiting.command("connect", true)).status, "connecting");
  assert.equal(attempts, 4);
});
test("browser ZIP: unwrap one directory, read locale, strip updater and reject privileged code", async () => {
  const dir = await mkdtemp(join(tmpdir(), "siam-ext-check-"));
  try {
    const manifest = {
      manifest_version: 3,
      name: "__MSG_label__",
      version: "1.0",
      default_locale: "es",
      update_url: "https://example.net/update",
      content_scripts: [{ matches: ["https://example.org/*"], css: ["style.css"] }],
    };
    const file = join(dir, "theme.zip");
    function pack() {
      return writeFile(
        file,
        zipSync({
          "theme/manifest.json": Buffer.from(JSON.stringify(manifest)),
          "theme/_locales/es/messages.json": Buffer.from('{"label":{"message":"Lectura"}}'),
          "theme/style.css": Buffer.from("body {line-height:1.6}"),
        }),
      );
    }
    await pack();
    const result = await readPackage(file);
    assert.equal(result.metadata.name, "Lectura");
    assert.equal(JSON.parse(result.files.get("manifest.json")).update_url, undefined);
    manifest.background = { service_worker: "worker.js" };
    await pack();
    await assert.rejects(readPackage(file), /privilegiadas/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

import { inspectStyle, stylesFor } from "../core/mobile-styles.mjs";
test("Android accepts only site-scoped styles without scripts, network or privileged permissions", async () => {
  const pkg = (changes = {}, css = "article {line-height: 1.7; color: #345 !important; }") =>
    zipSync({
      "manifest.json": Buffer.from(
        JSON.stringify({
          manifest_version: 3,
          name: "Estudio",
          version: "1",
          content_scripts: [{ matches: ["https://example.org/*"], css: ["reader.css"] }],
          ...changes,
        }),
      ),
      "reader.css": Buffer.from(css),
    });
  const item = await inspectStyle(pkg());
  assert.deepEqual(item.sites, ["example.org"]);
  assert.equal(item.css, "article{line-height:1.7;color:#345 !important}");
  for (const changes of [
    { permissions: ["storage"] },
    { background: {} },
    { content_scripts: [{ matches: ["<all_urls>"], css: ["reader.css"] }] },
    {
      content_scripts: [
        { matches: ["https://example.org/*"], css: ["reader.css"], js: ["reader.js"] },
      ],
    },
  ])
    await assert.rejects(inspectStyle(pkg(changes)));
  for (const css of [
    "p{color:url(https://example.org)}",
    "@import 'x';",
    "body{display:none}",
    "input[value]{color:red}",
  ])
    await assert.rejects(inspectStyle(pkg({}, css)));
  assert.deepEqual(stylesFor("default", {}, true), []);
  assert.deepEqual(stylesFor("default", { freeSoftwareOnly: true }, false), []);
});

test("Rust weekly boundaries, task ratios and home layout survive settings validation", () => {
  const wasm = runtime();
  const monday = wasm.ordinal(2026, 12, 28);
  for (let i = 0; i < 7; i++) assert.equal(wasm.week_slot(monday + 5, monday + i), i);
  assert.equal(wasm.week_slot(monday, monday - 1), -1);
  assert.equal(wasm.week_slot(monday, monday + 7), -1);
  assert.equal(wasm.progress_ratio(0, 0), 0);
  assert.equal(wasm.progress_ratio(2, 3), 667);
  assert.equal(wasm.progress_ratio(11, 10), 1000);
  assert.equal(wasm.widget_target(0, -1, 4), -1);
  assert.equal(wasm.widget_target(1, 2, 4), 3);
  assert.deepEqual(cleanSettings({ homePulse: ["week", "week", "memo", "user-code"] }).homePulse, [
    "week",
    "memo",
  ]);
});
test("Nested MV3 filter packages never broaden unsupported rule conditions", async () => {
  const make = (condition, action = "block") =>
    zipSync({
      "filter/manifest.json": Buffer.from(
        JSON.stringify({
          manifest_version: 3,
          version: "1.0",
          name: "Lectura sin anuncios",
          permissions: ["declarativeNetRequest"],
          declarative_net_request: {
            rule_resources: [{ id: "ads", enabled: true, path: "rules.json" }],
          },
        }),
      ),
      "filter/rules.json": Buffer.from(
        JSON.stringify([{ id: 1, action: { type: action }, condition }]),
      ),
    });
  const scope = { requestDomains: ["ADS.example.org"] };
  const ext = await inspectStyle(make(scope));
  assert.deepEqual(ext.sites, ["ads.example.org"]);
  assert.equal(ext.type, "block");
  for (const condition of [
    { ...scope, resourceTypes: ["image"] },
    { ...scope, excludedRequestDomains: ["x.ads.example.org"] },
    { requestDomains: ["*"] },
    { requestDomains: ["ads..org"] },
  ])
    await assert.rejects(inspectStyle(make(condition)));
  await assert.rejects(inspectStyle(make(scope, "redirect")));
  const previous = globalThis.localStorage;
  try {
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      value: {
        getItem: (key) =>
          key === "siam-reading-work" ? JSON.stringify([ext, { ...ext, disabled: true }]) : null,
      },
    });
    assert.equal(stylesFor("work", {}, false).length, 1);
    assert.equal(stylesFor("work", {}, false, true).length, 2);
    assert.deepEqual(stylesFor("private", {}, false), []);
    assert.deepEqual(stylesFor("work", {}, true), []);
  } finally {
    delete globalThis.localStorage;
    if (previous)
      Object.defineProperty(globalThis, "localStorage", { configurable: true, value: previous });
  }
});
