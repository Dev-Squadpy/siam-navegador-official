import test from "node:test";
import assert from "node:assert/strict";
import { requiredReleaseAssets, validateReleaseAssets } from "../core/release-assets.mjs";
const files = requiredReleaseAssets("0.9.0");
function manifests() {
  const result = {};
  for (const [id, filter] of [
    ["linux-x64", "-linux-"],
    ["windows-x64", "-win-"],
    ["macos-x64", "-mac-x64."],
    ["macos-arm64", "-mac-arm64."],
  ]) {
    result[`SHA256SUMS-${id}.txt`] = files
      .filter((f) => f.includes(filter))
      .map((f) => `${"a".repeat(64)}  ${f}\n`)
      .join("");
  }
  return result;
}
test("release requires installers and portable packages for all four platform/architecture variants", () => {
  assert.equal(validateReleaseAssets("0.9.0", files, manifests()).length, 9);
  for (const missing of files)
    assert.throws(
      () =>
        validateReleaseAssets(
          "0.9.0",
          files.filter((f) => f !== missing),
          manifests(),
        ),
      /Missing release download/,
    );
});
test("release rejects incomplete, duplicate or invalid checksums before publication", () => {
  const missing = manifests();
  delete missing["SHA256SUMS-macos-arm64.txt"];
  assert.throws(() => validateReleaseAssets("0.9.0", files, missing), /Missing platform/);
  const duplicate = manifests();
  duplicate["SHA256SUMS-linux-x64.txt"] += duplicate["SHA256SUMS-linux-x64.txt"];
  assert.throws(() => validateReleaseAssets("0.9.0", files, duplicate), /duplicate/);
  const invalid = manifests();
  invalid["SHA256SUMS-linux-x64.txt"] = "bad checksum";
  assert.throws(() => validateReleaseAssets("0.9.0", files, invalid), /Invalid/);
  const omitted = manifests();
  omitted["SHA256SUMS-linux-x64.txt"] = omitted["SHA256SUMS-linux-x64.txt"]
    .trim()
    .split("\n")
    .slice(1)
    .join("\n");
  assert.throws(() => validateReleaseAssets("0.9.0", files, omitted), /Missing checksum/);
});
