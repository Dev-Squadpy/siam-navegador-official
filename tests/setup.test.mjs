import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { SETUP_LAYOUTS, assertSoftwareAction } from "../core/setup.mjs";
import { parseLaunch } from "../core/launch.mjs";
import { cleanSettings } from "../core/browser.cjs";
import { createExtensions } from "../core/extensions.cjs";

test("layout presets survive preference validation, with bounded dimensions", () => {
  for (const preset of SETUP_LAYOUTS) {
    const clean = cleanSettings(preset.settings);
    for (const [key, value] of Object.entries(preset.settings))
      assert.deepEqual(clean[key], value, `${preset.id}.${key}`);
  }
  assert.equal(cleanSettings({ sidebarWidth: 99999, tabHeight: -50 }).sidebarWidth, 420);
  assert.equal(cleanSettings({ sidebarWidth: 99999, tabHeight: -50 }).tabHeight, 28);
});
test("free-software preferences cannot be bypassed by mixed settings patches", () => {
  const settings = cleanSettings({
    freeSoftwareOnly: true,
    sidebar: ["gemini", "whatsapp"],
    assistantEnabled: true,
    setupComplete: true,
  });
  assert.deepEqual(settings.sidebar, []);
  assert.equal(settings.assistantEnabled, false);
  assert.equal(settings.setupComplete, true);
  for (const action of [
    "extensions-prepare",
    "extensions-install",
    "vpn",
    "vpn-download",
    "assistant",
    "molly-chat",
    "molly-provider",
  ])
    assert.throws(() => assertSoftwareAction(settings, action), /licencia/);
  for (const action of [
    "navigate",
    "import-browser-preview",
    "vault-create",
    "open-tor",
    "molly-cancel",
    "extensions-remove",
  ])
    assert.doesNotThrow(() => assertSoftwareAction(settings, action));
  assert.equal(cleanSettings({ freeSoftwareOnly: "true" }).freeSoftwareOnly, false);
});
test("CLI accepts multiple isolated profiles and rejects traversal, invalid layouts and credential URLs", () => {
  const id = "12345678-1234-1234-1234-123456789abc";
  const parsed = parseLaunch([
    "--profile=default",
    `--profile=${id}`,
    `--profile=${id}`,
    "--layout=bottom",
    "--free-software-only",
    "--setup",
    "https://example.com/?a=1&b=2",
  ]);
  assert.deepEqual(parsed.profiles, ["default", id]);
  assert.ok(parsed.flags.includes("--siam-layout=bottom"));
  assert.ok(parsed.flags.includes("--siam-free-software-only"));
  for (const args of [
    ["--profile=../escape"],
    ["--layout=bogus"],
    ["--data-dir="],
    ["https://user:secret@example.com"],
    ["javascript:alert(1)"],
    ["--unknown"],
  ])
    assert.throws(() => parseLaunch(args));
});
test("free-software mode unloads installed extensions, blocks installation and verifies before restoring", async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), "siam-free-"));
  const selected = path.join(tmp, "source"),
    root = path.join(tmp, "installed");
  await mkdir(selected);
  await writeFile(
    path.join(selected, "manifest.json"),
    JSON.stringify({
      manifest_version: 3,
      name: "Fixture",
      version: "1.0",
      content_scripts: [{ matches: ["https://example.com/*"], js: ["content.js"] }],
    }),
  );
  await writeFile(path.join(selected, "content.js"), "document.body.dataset.fixture='yes'");
  const removed = [];
  let loads = 0;
  const session = {
    extensions: {
      loadExtension: async () => ({ id: `runtime-${++loads}` }),
      removeExtension: (id) => removed.push(id),
    },
  };
  const ext = createExtensions({
    root,
    pickDirectory: async () => selected,
    getSession: () => session,
  });
  try {
    await ext.load();
    const review = await ext.prepare();
    await ext.install(review.ticket);
    const id = ext.list().entries[0].id;
    await ext.restrict(true);
    assert.deepEqual(removed, ["runtime-1"]);
    assert.equal(loads, 1);
    assert.equal(ext.list().entries[0].status, "blocked");
    await assert.rejects(ext.prepare(), /bloqueadas/);
    await assert.rejects(ext.install(review.ticket), /bloqueadas/);
    await ext.restrict(false);
    assert.equal(loads, 2);
    await ext.restrict(true);
    await writeFile(path.join(root, id, "content.js"), "tampered");
    await ext.restrict(false);
    assert.equal(loads, 2);
    assert.equal(ext.list().entries[0].status, "blocked");
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
});

test("activation waits for an in-flight native extension load and removes its runtime", async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), "siam-free-race-"));
  const selected = path.join(tmp, "source"),
    root = path.join(tmp, "installed");
  await mkdir(selected);
  await writeFile(
    path.join(selected, "manifest.json"),
    JSON.stringify({
      manifest_version: 3,
      name: "Race fixture",
      version: "1.0",
      content_scripts: [{ matches: ["https://example.com/*"], js: ["content.js"] }],
    }),
  );
  await writeFile(path.join(selected, "content.js"), "document.body.dataset.fixture='yes'");
  let loaded, release;
  const started = new Promise((resolve) => {
    loaded = resolve;
  });
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  const removed = [];
  const ext = createExtensions({
    root,
    pickDirectory: async () => selected,
    getSession: () => ({
      extensions: {
        loadExtension: async () => {
          loaded();
          await gate;
          return { id: "racing-runtime" };
        },
        removeExtension: (id) => removed.push(id),
      },
    }),
  });
  try {
    await ext.load();
    const review = await ext.prepare();
    const install = assert.rejects(ext.install(review.ticket), /política/);
    await started;
    let complete = false;
    const restrict = ext.restrict(true).then(() => {
      complete = true;
    });
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(complete, false);
    release();
    await install;
    await restrict;
    assert.deepEqual(removed, ["racing-runtime"]);
    assert.equal(ext.list().entries.length, 0);
  } finally {
    release();
    await rm(tmp, { recursive: true, force: true });
  }
});
