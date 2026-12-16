import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdtemp, writeFile, rm, readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import https from "node:https";
import { cleanSessions, snapshotTabs, tabRows } from "../core/tab-sessions.mjs";
const require = createRequire(import.meta.url);
const { createVault, parsePasswordCSV } = require("../core/vault.cjs");
const { createExtensions, readExtension } = require("../core/extensions.cjs");
const { createShare, normalizeControl } = require("../core/share.cjs");
const { checkSource } = require("../core/source-check.cjs");
const { createActions } = require("../core/actions.cjs");
const { parsePolicy } = require("../core/policy.cjs");
test("tree collapse hides all descendants, keeps siblings and survives cycles; filtered sessions remap indices", () => {
  const tabs = [
    { id: "a", url: "https://a.test" },
    { id: "b", parentId: "a", url: "https://a.test/b" },
    { id: "c", parentId: "b", url: "https://a.test/c" },
    { id: "d", url: "https://b.test" },
  ];
  assert.deepEqual(
    tabRows(tabs, "tree", new Set(["a"])).map((r) => r.tab.id),
    ["a", "d"],
  );
  assert.deepEqual(
    tabRows(tabs, "tree").map((r) => r.depth),
    [0, 1, 2, 0],
  );
  assert.equal(
    tabRows(
      [
        { id: "a", parentId: "b" },
        { id: "b", parentId: "a" },
      ],
      "tree",
    ).length,
    2,
  );
  const s = cleanSessions([
    {
      id: "one",
      tabs: [
        { url: "file:///x" },
        { url: "https://a.test" },
        { url: "https://b.test", parentIndex: 1 },
      ],
      active: 2,
      tiled: [0, 1, 2],
    },
  ])[0];
  assert.equal(s.tabs[1].parentIndex, 0);
  assert.equal(s.active, 1);
  assert.deepEqual(s.tiled, [0, 1]);
  const saved = snapshotTabs(
    "normal",
    [...tabs, { id: "secret", url: "https://private.test", private: true }],
    "a",
    [],
  );
  assert.equal(saved.tabs.length, 4);
  assert.equal(
    saved.tabs.some((t) => t.url.includes("private")),
    false,
  );
  assert.equal(
    tabRows(tabs, "accordion", new Set(["group:n:a.test"])).filter((r) => r.type === "tab").length,
    1,
  );
});
test("vault encrypts multi-profile CSV, excludes secrets from metadata, rejects tampering and expires", async () => {
  let raw,
    clock = 1000,
    fail = false;
  const v = createVault({
    read: async () => {
      if (!raw) throw Object.assign(Error(), { code: "ENOENT" });
      return raw;
    },
    write: async (s) => {
      if (fail) throw Error("disk");
      raw = s;
    },
    storage: {},
    now: () => clock,
  });
  await v.load();
  await v.create("passphrase", "correct horse battery staple");
  const csv = 'name,url,username,password\nSite,https://example.com/login,ana,"s,ecret"\n';
  for (const profile of ["Work", "Personal"]) {
    const p = v.preview(csv, profile);
    await v.apply(p.ticket);
    await assert.rejects(v.apply(p.ticket));
  }
  assert.equal(v.snapshot().entries.length, 2);
  assert.equal(raw.includes("s,ecret"), false);
  assert.equal(JSON.stringify(v.snapshot()).includes("s,ecret"), false);
  const id = v.snapshot().entries[0].id;
  assert.equal(v.get(id).password, "s,ecret");
  fail = true;
  await assert.rejects(v.remove(id), /disk/);
  assert.equal(v.get(id).password, "s,ecret");
  fail = false;
  v.lock();
  await assert.rejects(v.unlock("a wrong long enough phrase"));
  await v.unlock("correct horse battery staple");
  assert.equal(v.get(id).password, "s,ecret");
  clock += 300001;
  assert.equal(v.snapshot().locked, true);
  assert.throws(() => v.get(id));
  const d = JSON.parse(raw);
  d.tag = Buffer.alloc(16).toString("base64");
  raw = JSON.stringify(d);
  await v.load();
  await assert.rejects(v.unlock("correct horse battery staple"));
  assert.throws(() => parsePasswordCSV("url,username,password\nfile:///secret,a,b"));
});
test("OS vault fails closed on insecure Linux storage and corrupted files cannot be overwritten", async () => {
  const storage = {
    getSelectedStorageBackend: () => "basic_text",
    isAsyncEncryptionAvailable: async () => false,
  };
  const v = createVault({
    read: async () => "{bad",
    write: async () => assert.fail("must not write"),
    storage,
  });
  await v.load();
  assert.equal(v.snapshot().mode, "invalid");
  await assert.rejects(v.create("os"));
  const empty = createVault({
    read: async () => {
      throw Object.assign(Error(), { code: "ENOENT" });
    },
    write: async () => {},
    storage,
  });
  await empty.load();
  await assert.rejects(empty.create("os"));
});
test("extensions require bounded isolated content scripts, snapshot reviewed bytes and block modified files", async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), "siam-ext-"));
  const selected = path.join(tmp, "selected"),
    root = path.join(tmp, "installed");
  await import("node:fs/promises").then((fs) => fs.mkdir(selected));
  const manifest = {
    manifest_version: 3,
    name: "Test",
    version: "1.0",
    content_scripts: [{ matches: ["https://example.com/*"], js: ["script.js"] }],
  };
  await writeFile(path.join(selected, "manifest.json"), JSON.stringify(manifest));
  await writeFile(path.join(selected, "script.js"), 'document.documentElement.dataset.siam="yes"');
  const loaded = [],
    removed = [],
    session = {
      extensions: {
        loadExtension: async (dir) => {
          loaded.push(dir);
          return { id: "runtime" };
        },
        removeExtension: (id) => removed.push(id),
      },
    };
  try {
    const e = createExtensions({
      root,
      getSession: () => session,
      pickDirectory: async () => selected,
    });
    await e.load();
    const review = await e.prepare();
    await writeFile(path.join(selected, "script.js"), 'throw Error("changed")');
    await e.install(review.ticket);
    assert.equal(loaded.length, 1);
    assert.equal(
      (await readFile(path.join(loaded[0], "script.js"), "utf8")).includes("dataset"),
      true,
    );
    assert.ok((await e.export(e.list().entries[0].id)).length > 100);
    await assert.rejects(e.install(review.ticket));
    await writeFile(path.join(loaded[0], "script.js"), "tampered");
    const fresh = createExtensions({
      root,
      getSession: () => session,
      pickDirectory: async () => selected,
    });
    await fresh.load();
    assert.equal(fresh.list().entries[0].status, "blocked");
    assert.equal(loaded.length, 1);
    await assert.rejects(fresh.export(fresh.list().entries[0].id));
    manifest.background = { service_worker: "script.js" };
    await writeFile(path.join(selected, "manifest.json"), JSON.stringify(manifest));
    await assert.rejects(readExtension(selected), /privilegiadas/);
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
});
test("sharing uses authenticated TLS, rejects cross-origin and replay; control only runs after owner approval", async () => {
  const applied = [];
  let clock = Date.now();
  const share = createShare({
    getFrame: async () => ({ bytes: Buffer.from("jpeg"), context: { tabId: "normal", epoch: 1 } }),
    applyControl: async (c, a) => applied.push({ c, a }),
    assetRoot: path.resolve("public"),
    now: () => clock,
  });
  try {
    const state = await share.start({
      scope: "tab",
      tabId: "normal",
      consent: true,
      allowControl: true,
    });
    const link = new URL(state.urls[0]),
      token = link.hash.slice(1),
      ca = share.certificate();
    const req = (pathname, { auth = true, origin, host, method = "GET", body } = {}) =>
      new Promise((resolve, reject) => {
        const r = https.request(
          {
            hostname: "127.0.0.1",
            servername: "localhost",
            port: state.port,
            path: pathname,
            method,
            ca,
            headers: {
              ...(auth ? { Authorization: `Bearer ${token}` } : {}),
              ...(origin ? { Origin: origin } : {}),
              ...(host ? { Host: host } : {}),
              ...(body ? { "Content-Type": "application/json" } : {}),
            },
          },
          (res) => {
            const chunks = [];
            res.on("data", (c) => chunks.push(c));
            res.on("end", () =>
              resolve({
                status: res.statusCode,
                headers: res.headers,
                body: Buffer.concat(chunks).toString(),
              }),
            );
          },
        );
        r.on("error", reject);
        r.end(body ? JSON.stringify(body) : undefined);
      });
    assert.equal((await req("/status", { auth: false })).status, 401);
    assert.equal((await req("/status", { origin: "https://evil.test" })).status, 403);
    assert.equal((await req("/status", { host: "evil.test" })).status, 403);
    const frame = await req("/frame");
    assert.equal(frame.status, 200);
    assert.equal(frame.headers["cache-control"], "no-store");
    const action = { kind: "click", x: 0.5, y: 0.4 };
    const result = await req("/control", {
      method: "POST",
      body: { frame: frame.headers["x-siam-frame"], action },
    });
    assert.equal(result.status, 202);
    assert.equal(applied.length, 0);
    const id = JSON.parse(result.body).id;
    await share.decide(id, true);
    assert.equal(applied.length, 1);
    await assert.rejects(share.decide(id, true));
    const second = await req("/control", {
      method: "POST",
      body: { frame: frame.headers["x-siam-frame"], action },
    });
    clock += 16000;
    await assert.rejects(share.decide(JSON.parse(second.body).id, true));
    assert.equal(applied.length, 1);
    assert.throws(() => normalizeControl({ kind: "key", key: "F12" }));
    assert.throws(() => normalizeControl({ kind: "click", x: 2, y: 0 }));
  } finally {
    share.stop();
    assert.equal(share.snapshot().active, false);
  }
});
test("source check revalidates redirects, bounds content and never labels claims true", async () => {
  const response = new Response(
    "<title>Source</title><article><p>A reported claim.</p></article>",
    { headers: { "content-type": "text/html" } },
  );
  const result = await checkSource("https://example.com", { fetcher: async () => response });
  assert.equal(result.sha256.length, 64);
  assert.equal(result.https, true);
  assert.match(result.notice, /No certifica/);
  let requests = 0;
  await assert.rejects(
    checkSource("https://example.com", {
      fetcher: async () => {
        requests++;
        return new Response(null, { status: 302, headers: { location: "https://forbidden.test" } });
      },
      allowed: (u) => !u.includes("forbidden"),
    }),
    /política/,
  );
  assert.equal(requests, 1);
});
test("managed defaults deny optional sensitive features and agent pause revokes pending proposals", async () => {
  assert.deepEqual(parsePolicy({ version: 1 }).features, {
    sharing: false,
    extensions: false,
    passwords: false,
    agents: false,
  });
  const executed = [];
  const a = createActions({ execute: async (x) => executed.push(x) });
  const p = await a.propose({
    type: "read-page",
    tabId: "tab-1",
    url: "https://example.com/",
    epoch: 3,
  });
  a.pause();
  await assert.rejects(a.decide(p.id, true));
  await assert.rejects(a.propose({ type: "navigate", url: "https://example.com" }));
  a.pause(false);
  await assert.rejects(a.decide(p.id, true));
  assert.equal(executed.length, 0);
  assert.equal(JSON.stringify(a.audit()).includes("example.com"), false);
});
