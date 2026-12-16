import test from "node:test";
import assert from "node:assert/strict";
import {
  assertDraftRevision,
  assertEmptyPrereleaseDraft,
  platformReleaseAssets,
  validatePlatformManifest,
} from "../core/release-assets.mjs";
test("only empty prerelease drafts can be retargeted after an interrupted build", () => {
  const draft = { draft: true, prerelease: true, assets: [] };
  assert.doesNotThrow(() => assertEmptyPrereleaseDraft(draft));
  for (const patch of [
    { draft: false },
    { prerelease: false },
    { assets: undefined },
    { assets: [{ name: "package.zip" }] },
  ])
    assert.throws(() => assertEmptyPrereleaseDraft({ ...draft, ...patch }));
});
test("publishing refuses a public release, another commit or a non-prerelease draft", () => {
  const revision = "a".repeat(40),
    draft = { draft: true, prerelease: true, target_commitish: revision };
  assert.doesNotThrow(() => assertDraftRevision(draft, revision));
  for (const patch of [
    { draft: false },
    { prerelease: false },
    { target_commitish: "main" },
    { target_commitish: "b".repeat(40) },
  ])
    assert.throws(() => assertDraftRevision({ ...draft, ...patch }, revision));
});
test("each native runner uploads only its own complete platform files with unique checksums", () => {
  for (const platform of ["linux-x64", "windows-x64", "macos-x64", "macos-arm64"]) {
    const names = platformReleaseAssets("0.15.0", platform);
    const manifest = names.map((n) => "a".repeat(64) + "  " + n).join("\n");
    assert.deepEqual([...validatePlatformManifest("0.15.0", platform, manifest).keys()], names);
    assert.throws(() => validatePlatformManifest("0.15.0", platform, manifest + "\n" + manifest));
    assert.throws(() =>
      validatePlatformManifest("0.15.0", platform, "a".repeat(64) + "  ../invalid.exe"),
    );
  }
  assert.throws(() => platformReleaseAssets("0.15.0", "unknown"));
});
