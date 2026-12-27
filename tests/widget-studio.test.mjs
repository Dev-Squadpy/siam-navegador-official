import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createVault } from "../core/vault.cjs";
import { readExtension } from "../core/extensions.cjs";
import { cleanAppearance } from "../core/appearance.mjs";
import { modules, packs, moveWidget } from "../core/widget-studio.mjs";
test("Profile backups are encrypted and isolated from the original vault", async () => {
  const pass = "Siam test passphrase 977";
  let original;
  const vault = createVault({ write: async (s) => (original = s) });
  await vault.create("passphrase", pass);
  for (const p of ["a", "b"])
    await vault.apply(
      vault.preview("url,username,password\nhttps://" + p + ".example,user,sample-secret-" + p, p)
        .ticket,
    );
  const before = original,
    backup = await vault.exportProfile("b");
  assert.equal(before, original);
  assert.ok(!backup.includes("sample-secret"));
  const reopened = createVault({ read: async () => backup });
  await reopened.load();
  await reopened.unlock(pass);
  assert.deepEqual(
    reopened.snapshot().entries.map((r) => r.profile),
    ["b"],
  );
  vault.lock();
  await assert.rejects(vault.exportProfile("a"));
});
test("Catalog styles pass normal review", async () => {
  for (const id of ["links", "motion", "print", "reading"]) {
    const { metadata } = await readExtension("core/store/" + id);
    assert.deepEqual(metadata.origins, ["https://*/*"]);
    assert.deepEqual(metadata.permissions, []);
  }
});
test("Gecko CSS module is portable, privileged APIs are rejected", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "siam-css-"));
  try {
    const manifest = {
      name: "portable",
      version: "1.0",
      manifest_version: 2,
      browser_specific_settings: { gecko: { id: "foo@example.org" } },
      content_scripts: [{ matches: ["https://example.org/*"], css: ["style.css"] }],
    };
    await writeFile(path.join(dir, "style.css"), "p{color:blue}");
    const save = () => writeFile(path.join(dir, "manifest.json"), JSON.stringify(manifest));
    await save();
    assert.equal(
      JSON.parse((await readExtension(dir)).files.get("manifest.json")).manifest_version,
      3,
    );
    manifest.permissions = ["cookies"];
    await save();
    await assert.rejects(readExtension(dir));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
test("Studio preserves enabled order and filters unsupported cards", () => {
  const all = Object.keys(modules);
  assert.deepEqual(
    cleanAppearance({ homeWidgets: [...all, "x"], wideWidgets: ["calc", "x"] }).wideWidgets,
    ["calc"],
  );
  for (const [widgetPack, homeWidgets] of Object.entries(packs))
    assert.deepEqual(cleanAppearance({ homeWidgets, widgetPack }).homeWidgets, homeWidgets);
  assert.deepEqual(moveWidget(["calc", "qr"], "qr", -1), ["qr", "calc"]);
});

import { readPackage } from "../core/extensions.cjs";
import { zipSync } from "fflate";
test("Package digest is independent of archive order and forbidden paths fail", async () => {
  const d = await mkdtemp(path.join(os.tmpdir(), "siam-test-"));
  try {
    const file = path.join(d, "local.zip"),
      folder = await readExtension("core/store/links");
    await writeFile(file, zipSync(Object.fromEntries([...folder.files].reverse())));
    assert.equal((await readPackage(file)).digest, folder.digest);
    for (const name of ["../style.css", "META-INF/signature.rsa", "C:/file.css", "sub/CON.js"]) {
      await writeFile(
        file,
        zipSync({ ...Object.fromEntries(folder.files), [name]: Buffer.from("bad") }),
      );
      await assert.rejects(readPackage(file));
    }
  } finally {
    await rm(d, { recursive: true, force: true });
  }
});

import { chooseCards, appStats, repoPath, publicAddress } from "../core/widget-extras.mjs";
test("Studio only accepts known widgets and HTTPS links without credentials", () => {
  assert.deepEqual(chooseCards('["ram","ram","creator","constructor","untrusted"]', modules), [
    "ram",
  ]);
  assert.throws(() => chooseCards("{}", modules));
  assert.throws(() => repoPath("dev/.."));
  assert.equal(repoPath("dev/siam-web"), "dev/siam-web");
  for (const uri of ["https://user:pwd@example.org", "javascript:alert(1)", "file:///tmp"])
    assert.throws(() => publicAddress(uri));
});
test("Shared tab processes count once in Siam totals", () => {
  const stats = appStats(
    [{ pid: 2, memory: { workingSetSize: 2048 }, cpu: { percentCPUUsage: 4 } }, { pid: 3 }],
    [
      [1, 2],
      [2, 2],
      [3, 4],
    ],
    {},
  );
  assert.deepEqual(
    stats.tabs.map((t) => t.mb),
    [2, 2, 0],
  );
  assert.equal(stats.ram, 2);
  assert.equal(stats.cpu, 4);
});
